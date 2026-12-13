import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { hashPassword, verifyPassword } from './passwords.js';
import { createSessionStore, hashToken } from './sessions.js';
import { createApp } from '../app.js';
import { config } from '../config/index.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';

async function makeTempDir() {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-auth-'));
}

const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

async function startServer(options = {}) {
  const sessionDir = options.sessionDir || (await makeTempDir());
  const dbName = options.dbName || `sos_test_${randomBytes(4).toString('hex')}`;
  const mongoUri = options.mongoUri || TEST_MONGO_URI;
  const app = await createApp({
    sessionDir,
    mongoUri,
    mongoDbName: dbName,
    devLogin: options.devLogin === undefined ? DEV_LOGIN : options.devLogin,
    devPassword: options.devPassword === undefined ? DEV_PASSWORD : options.devPassword,
    clearDevPassword: false,
    serveStatic: false,
    log: () => {},
    auth: options.auth,
  });
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    app,
    sessionDir,
    dbName,
    mongoUri,
    port,
    base: `http://127.0.0.1:${port}`,
    async close() {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      if (app.locals.closeMongo) await app.locals.closeMongo();
      const cleaner = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 5000 });
      await cleaner.connect();
      await cleaner.db(dbName).dropDatabase();
      await cleaner.close();
      if (!options.keepDir) {
        await fs.promises.rm(sessionDir, { recursive: true, force: true });
      }
    },
  };
}

function cookieFrom(response) {
  const raw = response.headers.getSetCookie?.() || [];
  const header = raw[0] || response.headers.get('set-cookie') || '';
  const match = String(header).match(/sos_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

async function request(base, pathname, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = `sos_session=${cookie}`;
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { response, data, cookie: cookieFrom(response), setCookie: response.headers.get('set-cookie') || '' };
}

async function login(base, loginName, password) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password },
  });
}

describe('passwords', () => {
  it('verifies the correct password and rejects a wrong one', async () => {
    const stored = await hashPassword('correct-horse');
    assert.equal(await verifyPassword('correct-horse', stored), true);
    assert.equal(await verifyPassword('wrong-horse', stored), false);
    assert.match(stored, /^scrypt\$/);
  });

  it('salts hashes so the same password produces different strings', async () => {
    const first = await hashPassword('same-password');
    const second = await hashPassword('same-password');
    assert.notEqual(first, second);
    assert.equal(await verifyPassword('same-password', first), true);
    assert.equal(await verifyPassword('same-password', second), true);
  });
});

describe('auth api', () => {
  let server;

  before(async () => {
    server = await startServer();
  });

  after(async () => {
    if (server) await server.close();
  });

  it('rejects duplicate login in another case, short password and invalid role', async () => {
    const auth = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
    assert.equal(auth.response.status, 200);

    const created = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: auth.cookie,
      body: { login: 'AliceUser', password: 'password1', role: 'client' },
    });
    assert.equal(created.response.status, 201);

    const duplicate = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: auth.cookie,
      body: { login: 'aliceuser', password: 'password1', role: 'client' },
    });
    assert.equal(duplicate.response.status, 409);

    const shortPassword = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: auth.cookie,
      body: { login: 'shorty', password: '1234567', role: 'client' },
    });
    assert.equal(shortPassword.response.status, 400);

    const badRole = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: auth.cookie,
      body: { login: 'badrole', password: 'password1', role: 'superadmin' },
    });
    assert.equal(badRole.response.status, 400);
  });

  it('sets a cookie on successful login and returns login and role from me', async () => {
    const auth = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
    assert.equal(auth.response.status, 200);
    assert.ok(auth.cookie);
    assert.match(auth.setCookie, /HttpOnly/i);
    assert.match(auth.setCookie, /SameSite=Lax/i);
    assert.deepEqual(auth.data, { login: DEV_LOGIN, role: 'dev' });

    const me = await request(server.base, '/api/auth/me', { cookie: auth.cookie });
    assert.equal(me.response.status, 200);
    assert.deepEqual(me.data, { login: DEV_LOGIN, role: 'dev' });
  });

  it('returns the same 401 for a wrong password and an unknown login', async () => {
    const wrong = await login(server.base, DEV_LOGIN, 'definitely-wrong');
    const missing = await login(server.base, 'nobody-here', 'definitely-wrong');
    assert.equal(wrong.response.status, 401);
    assert.equal(missing.response.status, 401);
    assert.deepEqual(wrong.data, missing.data);
    assert.equal(wrong.data.error, 'Неверный логин или пароль');
  });

  it('does not allow a disabled user to log in', async () => {
    const auth = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
    const created = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: auth.cookie,
      body: { login: 'disabled-user', password: 'password1', role: 'client' },
    });
    assert.equal(created.response.status, 201);

    const patched = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'PATCH',
      cookie: auth.cookie,
      body: { disabled: true },
    });
    assert.equal(patched.response.status, 200);

    const denied = await login(server.base, 'disabled-user', 'password1');
    assert.equal(denied.response.status, 401);
    assert.equal(denied.data.error, 'Неверный логин или пароль');
  });

  it('closes protected routes without login and keeps health open', async () => {
    const me = await request(server.base, '/api/auth/me');
    assert.equal(me.response.status, 401);

    const users = await request(server.base, '/api/admin/users');
    assert.equal(users.response.status, 401);

    const health = await request(server.base, '/api/health');
    assert.equal(health.response.status, 200);
    assert.deepEqual(health.data, { ok: true });
  });

  it('returns 403 for client and admin, and a list without passwordHash for dev', async () => {
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
    const clientCreated = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: dev.cookie,
      body: { login: 'plain-client', password: 'password1', role: 'client' },
    });
    assert.equal(clientCreated.response.status, 201);

    const adminCreated = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: dev.cookie,
      body: { login: 'plain-admin', password: 'password1', role: 'admin' },
    });
    assert.equal(adminCreated.response.status, 201);

    const clientAuth = await login(server.base, 'plain-client', 'password1');
    const clientList = await request(server.base, '/api/admin/users', { cookie: clientAuth.cookie });
    assert.equal(clientList.response.status, 403);

    const adminAuth = await login(server.base, 'plain-admin', 'password1');
    const adminList = await request(server.base, '/api/admin/users', { cookie: adminAuth.cookie });
    assert.equal(adminList.response.status, 403);

    const devList = await request(server.base, '/api/admin/users', { cookie: dev.cookie });
    assert.equal(devList.response.status, 200);
    assert.ok(Array.isArray(devList.data.users));
    assert.equal(JSON.stringify(devList.data).includes('passwordHash'), false);
    for (const user of devList.data.users) {
      assert.equal(Object.hasOwn(user, 'passwordHash'), false);
    }
  });

  it('lets only the developer create, change passwords and delete users', async () => {
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
    const adminAuth = await login(server.base, 'plain-admin', 'password1');
    const clientAuth = await login(server.base, 'plain-client', 'password1');

    const createByAdmin = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: adminAuth.cookie,
      body: { login: 'from-admin', password: 'password1', role: 'client' },
    });
    assert.equal(createByAdmin.response.status, 403);

    const createByClient = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: clientAuth.cookie,
      body: { login: 'from-client', password: 'password1', role: 'client' },
    });
    assert.equal(createByClient.response.status, 403);

    const list = await request(server.base, '/api/admin/users', { cookie: dev.cookie });
    const devUser = list.data.users.find((user) => user.login === DEV_LOGIN);
    const adminUser = list.data.users.find((user) => user.login === 'plain-admin');
    const clientUser = list.data.users.find((user) => user.login === 'plain-client');
    assert.ok(devUser);
    assert.ok(adminUser);
    assert.ok(clientUser);

    const changeByAdmin = await request(server.base, `/api/admin/users/${clientUser.id}`, {
      method: 'PATCH',
      cookie: adminAuth.cookie,
      body: { password: 'password2' },
    });
    assert.equal(changeByAdmin.response.status, 403);

    const changeByClient = await request(server.base, `/api/admin/users/${clientUser.id}`, {
      method: 'PATCH',
      cookie: clientAuth.cookie,
      body: { password: 'password2' },
    });
    assert.equal(changeByClient.response.status, 403);

    const changeByDev = await request(server.base, `/api/admin/users/${clientUser.id}`, {
      method: 'PATCH',
      cookie: dev.cookie,
      body: { password: 'password2' },
    });
    assert.equal(changeByDev.response.status, 200);

    const oldPassword = await login(server.base, 'plain-client', 'password1');
    assert.equal(oldPassword.response.status, 401);
    const newPassword = await login(server.base, 'plain-client', 'password2');
    assert.equal(newPassword.response.status, 200);

    const deleteByAdmin = await request(server.base, `/api/admin/users/${clientUser.id}`, {
      method: 'DELETE',
      cookie: adminAuth.cookie,
    });
    assert.equal(deleteByAdmin.response.status, 403);

    const deleteByClient = await request(server.base, `/api/admin/users/${adminUser.id}`, {
      method: 'DELETE',
      cookie: newPassword.cookie,
    });
    assert.equal(deleteByClient.response.status, 403);

    const selfDelete = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'DELETE',
      cookie: dev.cookie,
    });
    assert.equal(selfDelete.response.status, 403);

    const deleted = await request(server.base, `/api/admin/users/${clientUser.id}`, {
      method: 'DELETE',
      cookie: dev.cookie,
    });
    assert.equal(deleted.response.status, 200);

    const gone = await login(server.base, 'plain-client', 'password2');
    assert.equal(gone.response.status, 401);

    const selfDisableDev = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: dev.cookie,
      body: { disabled: true },
    });
    assert.equal(selfDisableDev.response.status, 403);
  });

  it('stores password hashes in Mongo and keeps them out of session files', async () => {
    const docs = await server.app.locals.auth.users.list();
    const raw = JSON.stringify(docs);
    assert.equal(raw.includes(DEV_PASSWORD), false);
    assert.equal(raw.includes('password1'), false);
    assert.equal(raw.includes('password2'), false);
    assert.equal(raw.includes('passwordHash'), true);
    assert.equal(raw.includes('scrypt$'), true);
    assert.equal(fs.existsSync(path.join(server.sessionDir, 'users.json')), false);

    const names = await fs.promises.readdir(server.sessionDir);
    for (const name of names) {
      const text = await fs.promises.readFile(path.join(server.sessionDir, name), 'utf8');
      assert.equal(text.includes(DEV_PASSWORD), false);
      assert.equal(text.includes('password1'), false);
      assert.equal(text.includes('passwordHash'), false);
    }
  });
});

describe('login lock and sessions', () => {
  it('locks login after maxFailures failed attempts', async () => {
    const server = await startServer();
    try {
      let last;
      for (let i = 0; i < config.auth.maxFailures; i += 1) {
        last = await login(server.base, DEV_LOGIN, 'wrong-password');
        assert.equal(last.response.status, 401);
      }
      const locked = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
      assert.equal(locked.response.status, 429);
      assert.ok(locked.data.error);
    } finally {
      await server.close();
    }
  });

  it('rejects an expired session and restores sessions after a store restart', async () => {
    const sessionDir = await makeTempDir();
    const server = await startServer({ sessionDir, keepDir: true });
    try {
      const auth = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
      assert.equal(auth.response.status, 200);
      assert.ok(auth.cookie);

      const restarted = createSessionStore(sessionDir, {
        ttlMs: config.auth.sessionTtlHours * 3600 * 1000,
      });
      const restored = await restarted.get(auth.cookie);
      assert.ok(restored);
      assert.ok(restored.userId);

      const sessionPath = path.join(sessionDir, `${hashToken(auth.cookie)}.json`);
      const stored = JSON.parse(await fs.promises.readFile(sessionPath, 'utf8'));
      assert.equal(JSON.stringify(stored).includes(auth.cookie), false);
      stored.expiresAt = new Date(Date.now() - 1000).toISOString();
      await fs.promises.writeFile(sessionPath, `${JSON.stringify(stored, null, 2)}\n`, 'utf8');

      const me = await request(server.base, '/api/auth/me', { cookie: auth.cookie });
      assert.equal(me.response.status, 401);
      assert.equal(fs.existsSync(sessionPath), false);
    } finally {
      await server.close();
      await fs.promises.rm(sessionDir, { recursive: true, force: true });
    }
  });
});

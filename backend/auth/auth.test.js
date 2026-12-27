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

async function login(base, loginName, password, app) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password, app },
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

  it('sets a cookie on successful login and returns login and role from me', async () => {
    const auth = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(auth.response.status, 200);
    assert.ok(auth.cookie);
    assert.match(auth.setCookie, /HttpOnly/i);
    assert.match(auth.setCookie, /SameSite=Lax/i);
    assert.deepEqual(auth.data, { login: DEV_LOGIN, role: 'dev' });

    const me = await request(server.base, '/api/auth/me', { cookie: auth.cookie });
    assert.equal(me.response.status, 200);
    assert.deepEqual(me.data, {
      login: DEV_LOGIN,
      role: 'dev',
      permissions: ['projects', 'users', 'ai'],
    });
  });

  it('returns the same 401 for a wrong password and an unknown login', async () => {
    const wrong = await login(server.base, DEV_LOGIN, 'definitely-wrong', 'admin');
    const missing = await login(server.base, 'nobody-here', 'definitely-wrong', 'admin');
    assert.equal(wrong.response.status, 401);
    assert.equal(missing.response.status, 401);
    assert.deepEqual(wrong.data, missing.data);
    assert.equal(wrong.data.error, 'Неверный логин или пароль');
  });

  it('does not allow a disabled user to log in', async () => {
    const auth = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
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

    const denied = await login(server.base, 'disabled-user', 'password1', 'client');
    assert.equal(denied.response.status, 401);
    assert.equal(denied.data.error, 'Неверный логин или пароль');
  });

  it('does not allow an archived user to log in', async () => {
    const auth = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    const created = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: auth.cookie,
      body: { login: 'archived-user', password: 'password1', role: 'client' },
    });
    assert.equal(created.response.status, 201);

    const patched = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'PATCH',
      cookie: auth.cookie,
      body: { status: 'archived' },
    });
    assert.equal(patched.response.status, 200);
    assert.equal(patched.data.user.status, 'archived');

    const denied = await login(server.base, 'archived-user', 'password1', 'client');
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
        last = await login(server.base, DEV_LOGIN, 'wrong-password', 'admin');
        assert.equal(last.response.status, 401);
      }
      const locked = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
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
      const auth = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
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

describe('login app and role', () => {
  let server;
  let clientLogin;
  let adminLogin;

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);

    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: dev.cookie,
      body: { name: 'Dialog studio' },
    });
    assert.equal(project.response.status, 201);

    clientLogin = 'role-client';
    const clientCreated = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: dev.cookie,
      body: {
        login: clientLogin,
        password: 'password1',
        role: 'client',
        projectId: project.data.project.id,
      },
    });
    assert.equal(clientCreated.response.status, 201);

    adminLogin = 'role-admin';
    const adminCreated = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: dev.cookie,
      body: { login: adminLogin, password: 'password1', role: 'admin' },
    });
    assert.equal(adminCreated.response.status, 201);
  });

  after(async () => {
    if (server) await server.close();
  });

  it('rejects a missing or unknown app with 400 and does not set a cookie', async () => {
    const missing = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: DEV_LOGIN, password: DEV_PASSWORD },
    });
    const other = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'other');
    assert.equal(missing.response.status, 400);
    assert.deepEqual(missing.data, { error: 'Некорректный запрос' });
    assert.equal(missing.cookie, '');
    assert.equal(other.response.status, 400);
    assert.deepEqual(other.data, { error: 'Некорректный запрос' });
    assert.equal(other.cookie, '');
  });

  it('lets each role sign in only to its own app', async () => {
    const clientOk = await login(server.base, clientLogin, 'password1', 'client');
    const devOk = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    const adminOk = await login(server.base, adminLogin, 'password1', 'admin');
    assert.equal(clientOk.response.status, 200);
    assert.equal(devOk.response.status, 200);
    assert.equal(adminOk.response.status, 200);
    assert.ok(clientOk.cookie);
    assert.ok(devOk.cookie);
    assert.ok(adminOk.cookie);
  });

  it('treats a wrong role like a wrong password and sets no cookie', async () => {
    const wrongPassword = await login(server.base, clientLogin, 'definitely-wrong', 'client');
    const clientAsAdmin = await login(server.base, clientLogin, 'password1', 'admin');
    const devAsClient = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'client');
    const adminAsClient = await login(server.base, adminLogin, 'password1', 'client');

    assert.equal(wrongPassword.response.status, 401);
    assert.equal(clientAsAdmin.response.status, 401);
    assert.equal(devAsClient.response.status, 401);
    assert.equal(adminAsClient.response.status, 401);
    assert.deepEqual(clientAsAdmin.data, wrongPassword.data);
    assert.deepEqual(devAsClient.data, wrongPassword.data);
    assert.deepEqual(adminAsClient.data, wrongPassword.data);
    assert.equal(clientAsAdmin.data.error, 'Неверный логин или пароль');
    assert.equal(clientAsAdmin.cookie, '');
    assert.equal(devAsClient.cookie, '');
    assert.equal(adminAsClient.cookie, '');
    assert.equal(clientAsAdmin.setCookie.includes('sos_session='), false);
    assert.equal(devAsClient.setCookie.includes('sos_session='), false);
    assert.equal(adminAsClient.setCookie.includes('sos_session='), false);
  });

  it('does not update lastLoginAt when the role does not match the app', async () => {
    const signedIn = await login(server.base, clientLogin, 'password1', 'client');
    assert.equal(signedIn.response.status, 200);
    const listed = await request(server.base, '/api/admin/users', {
      cookie: (await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin')).cookie,
    });
    const before = listed.data.users.find((user) => user.login === clientLogin);
    assert.ok(before.lastLoginAt);

    const denied = await login(server.base, clientLogin, 'password1', 'admin');
    assert.equal(denied.response.status, 401);

    const listedAgain = await request(server.base, '/api/admin/users', {
      cookie: (await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin')).cookie,
    });
    const afterUser = listedAgain.data.users.find((user) => user.login === clientLogin);
    assert.equal(afterUser.lastLoginAt, before.lastLoginAt);
  });

  it('counts a wrong-role attempt toward the lock like a wrong password', async () => {
    const isolated = await startServer();
    try {
      const dev = await login(isolated.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
      const created = await request(isolated.base, '/api/admin/users', {
        method: 'POST',
        cookie: dev.cookie,
        body: { login: 'lock-client', password: 'password1', role: 'client' },
      });
      assert.equal(created.response.status, 201);

      let last;
      for (let i = 0; i < config.auth.maxFailures; i += 1) {
        last = await login(isolated.base, 'lock-client', 'password1', 'admin');
        assert.equal(last.response.status, 401);
        assert.equal(last.data.error, 'Неверный логин или пароль');
      }
      const locked = await login(isolated.base, 'lock-client', 'password1', 'client');
      assert.equal(locked.response.status, 429);
      assert.ok(locked.data.error);
    } finally {
      await isolated.close();
    }
  });

  it('allows /api/dialog/start for a client session and forbids a dev session', async () => {
    const clientAuth = await login(server.base, clientLogin, 'password1', 'client');
    assert.equal(clientAuth.response.status, 200);
    const started = await request(server.base, '/api/dialog/start', { cookie: clientAuth.cookie });
    assert.equal(started.response.status, 200);

    const devAuth = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(devAuth.response.status, 200);
    const denied = await request(server.base, '/api/dialog/start', { cookie: devAuth.cookie });
    assert.equal(denied.response.status, 403);
    assert.deepEqual(denied.data, { error: 'Недостаточно прав' });
  });
});

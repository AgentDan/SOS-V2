import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

async function makeTempDir() {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-users-'));
}

async function startServer() {
  const sessionDir = await makeTempDir();
  const dbName = `sos_test_${randomBytes(4).toString('hex')}`;
  const app = await createApp({
    sessionDir,
    mongoUri: TEST_MONGO_URI,
    mongoDbName: dbName,
    devLogin: DEV_LOGIN,
    devPassword: DEV_PASSWORD,
    clearDevPassword: false,
    serveStatic: false,
    log: () => {},
  });
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    app,
    sessionDir,
    dbName,
    mongoUri: TEST_MONGO_URI,
    base: `http://127.0.0.1:${port}`,
    async close() {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      if (app.locals.closeMongo) await app.locals.closeMongo();
      const cleaner = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
      await cleaner.connect();
      await cleaner.db(dbName).dropDatabase();
      await cleaner.close();
      await fs.promises.rm(sessionDir, { recursive: true, force: true });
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

describe('admin users api', () => {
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
});

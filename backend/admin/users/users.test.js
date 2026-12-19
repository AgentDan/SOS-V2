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
  return { response, data, cookie: cookieFrom(response), text };
}

async function login(base, loginName, password, app) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password, app },
  });
}

function assertNoPassword(payload, secret) {
  const text = JSON.stringify(payload ?? null);
  assert.equal(text.includes('passwordHash'), false);
  assert.equal(text.includes('password'), false);
  if (secret) assert.equal(text.includes(secret), false);
}

async function createUser(base, cookie, body) {
  return request(base, '/api/admin/users', { method: 'POST', cookie, body });
}

describe('admin users api', () => {
  let server;
  let devCookie;
  let adminCookie;
  let clientCookie;
  let adminUser;
  let clientUser;
  let devUser;

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;

    const adminCreated = await createUser(server.base, devCookie, {
      login: 'plain-admin',
      password: 'admin-secret-1',
      type: 'admin',
    });
    assert.equal(adminCreated.response.status, 201);
    adminUser = adminCreated.data.user;

    const clientCreated = await createUser(server.base, devCookie, {
      login: 'plain-client',
      password: 'client-secret-1',
      type: 'client',
    });
    assert.equal(clientCreated.response.status, 201);
    clientUser = clientCreated.data.user;

    const adminAuth = await login(server.base, 'plain-admin', 'admin-secret-1', 'admin');
    assert.equal(adminAuth.response.status, 200);
    adminCookie = adminAuth.cookie;

    const clientAuth = await login(server.base, 'plain-client', 'client-secret-1', 'client');
    assert.equal(clientAuth.response.status, 200);
    clientCookie = clientAuth.cookie;

    const list = await request(server.base, '/api/admin/users', { cookie: devCookie });
    devUser = list.data.users.find((user) => user.login === DEV_LOGIN);
  });

  after(async () => {
    if (server) await server.close();
  });

  it('returns the public user fields and never password data', async () => {
    const list = await request(server.base, '/api/admin/users', { cookie: devCookie });
    assert.equal(list.response.status, 200);
    assertNoPassword(list.data, 'admin-secret-1');
    assertNoPassword(list.data, 'client-secret-1');
    const sample = list.data.users.find((user) => user.login === 'plain-client');
    assert.equal(sample.type, 'client');
    assert.equal(sample.active, true);
    assert.equal(sample.createdBy, DEV_LOGIN);
    assert.ok(sample.createdAt);
    assert.ok(sample.lastLoginAt);
    assert.equal(Object.hasOwn(sample, 'passwordHash'), false);
  });

  it('checks permissions for every users route', async () => {
    const targetId = clientUser.id;
    const routes = [
      { method: 'GET', path: '/api/admin/users' },
      { method: 'POST', path: '/api/admin/users', body: { login: 'perm-user', password: 'password1', type: 'client' } },
      { method: 'PATCH', path: `/api/admin/users/${targetId}`, body: { type: 'client' } },
      { method: 'POST', path: `/api/admin/users/${targetId}/password`, body: { password: 'password9' } },
      { method: 'DELETE', path: `/api/admin/users/${targetId}` },
    ];

    for (const route of routes) {
      const anonymous = await request(server.base, route.path, { method: route.method, body: route.body });
      assert.equal(anonymous.response.status, 401, `${route.method} ${route.path} without session`);

      const asClient = await request(server.base, route.path, {
        method: route.method,
        body: route.body,
        cookie: clientCookie,
      });
      assert.equal(asClient.response.status, 403, `${route.method} ${route.path} as Client`);
    }

    const adminList = await request(server.base, '/api/admin/users', { cookie: adminCookie });
    assert.equal(adminList.response.status, 200);
    assertNoPassword(adminList.data);

    const adminCreateDev = await createUser(server.base, adminCookie, {
      login: 'admin-made-dev',
      password: 'password1',
      type: 'dev',
    });
    assert.equal(adminCreateDev.response.status, 201);
    assert.equal(adminCreateDev.data.user.type, 'dev');

    const adminPatchDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'admin' },
    });
    assert.equal(adminPatchDev.response.status, 200);
    assert.equal(adminPatchDev.data.user.type, 'admin');

    const adminPromoteDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'dev' },
    });
    assert.equal(adminPromoteDev.response.status, 200);

    const adminPasswordDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}/password`, {
      method: 'POST',
      cookie: adminCookie,
      body: { password: 'password9' },
    });
    assert.equal(adminPasswordDev.response.status, 200);
    assertNoPassword(adminPasswordDev.data, 'password9');

    const adminDisableDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { active: false },
    });
    assert.equal(adminDisableDev.response.status, 200);

    const adminDeleteDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(adminDeleteDev.response.status, 200);

    const adminCreateClient = await createUser(server.base, adminCookie, {
      login: 'from-admin',
      password: 'password1',
      type: 'client',
    });
    assert.equal(adminCreateClient.response.status, 201);
    assertNoPassword(adminCreateClient.data, 'password1');

    const adminPatchClient = await request(server.base, `/api/admin/users/${adminCreateClient.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'admin' },
    });
    assert.equal(adminPatchClient.response.status, 200);

    const adminPasswordClient = await request(
      server.base,
      `/api/admin/users/${adminCreateClient.data.user.id}/password`,
      { method: 'POST', cookie: adminCookie, body: { password: 'password8' } },
    );
    assert.equal(adminPasswordClient.response.status, 200);
    assertNoPassword(adminPasswordClient.data, 'password8');

    const adminDeleteClient = await request(server.base, `/api/admin/users/${adminCreateClient.data.user.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(adminDeleteClient.response.status, 200);
  });

  it('rejects a duplicate login and a short password', async () => {
    const created = await createUser(server.base, devCookie, {
      login: 'AliceUser',
      password: 'password1',
      type: 'client',
    });
    assert.equal(created.response.status, 201);
    assertNoPassword(created.data, 'password1');

    const duplicate = await createUser(server.base, devCookie, {
      login: 'aliceuser',
      password: 'password1',
      type: 'client',
    });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.data.error, 'This login is already taken');

    const shortPassword = await createUser(server.base, devCookie, {
      login: 'shorty',
      password: '1234567',
      type: 'client',
    });
    assert.equal(shortPassword.response.status, 400);
    assert.equal(shortPassword.data.field, 'password');
  });

  it('blocks self-delete and last active Dev changes', async () => {
    const selfDelete = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(selfDelete.response.status, 409);

    const selfDisable = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { active: false },
    });
    assert.equal(selfDisable.response.status, 409);

    const demoteLast = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { type: 'admin' },
    });
    assert.equal(demoteLast.response.status, 409);
    assert.match(demoteLast.data.error, /last active Dev/);
  });

  it('ends sessions after disable, delete and password change', async () => {
    const created = await createUser(server.base, devCookie, {
      login: 'session-user',
      password: 'session-secret',
      type: 'client',
    });
    assert.equal(created.response.status, 201);
    const id = created.data.user.id;

    const first = await login(server.base, 'session-user', 'session-secret', 'client');
    assert.equal(first.response.status, 200);
    const disabled = await request(server.base, `/api/admin/users/${id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { active: false },
    });
    assert.equal(disabled.response.status, 200);
    const afterDisable = await request(server.base, '/api/auth/me', { cookie: first.cookie });
    assert.equal(afterDisable.response.status, 401);

    const denied = await login(server.base, 'session-user', 'session-secret', 'client');
    const wrong = await login(server.base, 'session-user', 'wrong-password', 'client');
    assert.equal(denied.response.status, 401);
    assert.deepEqual(denied.data, wrong.data);

    const enabled = await request(server.base, `/api/admin/users/${id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { active: true },
    });
    assert.equal(enabled.response.status, 200);

    const second = await login(server.base, 'session-user', 'session-secret', 'client');
    assert.equal(second.response.status, 200);
    const changed = await request(server.base, `/api/admin/users/${id}/password`, {
      method: 'POST',
      cookie: devCookie,
      body: { password: 'session-secret-2' },
    });
    assert.equal(changed.response.status, 200);
    assertNoPassword(changed.data, 'session-secret-2');
    const afterPassword = await request(server.base, '/api/auth/me', { cookie: second.cookie });
    assert.equal(afterPassword.response.status, 401);

    const third = await login(server.base, 'session-user', 'session-secret-2', 'client');
    assert.equal(third.response.status, 200);
    const removed = await request(server.base, `/api/admin/users/${id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);
    const afterDelete = await request(server.base, '/api/auth/me', { cookie: third.cookie });
    assert.equal(afterDelete.response.status, 401);

    const gone = await login(server.base, 'session-user', 'session-secret-2', 'client');
    assert.equal(gone.response.status, 401);
  });

  it('lets a Dev manage another Dev when more than one active Dev exists', async () => {
    const created = await createUser(server.base, devCookie, {
      login: 'second-dev',
      password: 'second-secret',
      type: 'dev',
    });
    assert.equal(created.response.status, 201);
    const other = await login(server.base, 'second-dev', 'second-secret', 'admin');
    assert.equal(other.response.status, 200);

    const disabled = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: other.cookie,
      body: { active: false },
    });
    assert.equal(disabled.response.status, 200);

    const lastDisable = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'PATCH',
      cookie: other.cookie,
      body: { active: false },
    });
    assert.equal(lastDisable.response.status, 409);

    const restored = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: other.cookie,
      body: { active: true },
    });
    assert.equal(restored.response.status, 200);

    const again = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(again.response.status, 200);
    devCookie = again.cookie;

    const deleted = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(deleted.response.status, 200);
  });
});

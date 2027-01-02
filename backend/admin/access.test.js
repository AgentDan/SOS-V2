import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../app.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

async function startServer() {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-access-'));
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
  return { response, data, cookie: cookieFrom(response) };
}

async function login(base, loginName, password, app) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password, app },
  });
}

describe('admin access and client projects', () => {
  let server;
  let devCookie;
  let adminCookie;
  let clientCookie;
  let adminUser;
  let clientUser;
  let bootstrapDev;
  let projectId;

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;

    const adminCreated = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'plain-admin', password: 'admin-secret-1', type: 'admin' },
    });
    assert.equal(adminCreated.response.status, 201);
    adminUser = adminCreated.data.user;

    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Access studio' },
    });
    assert.equal(project.response.status, 201);
    projectId = project.data.project.id;

    const clientCreated = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: {
        login: 'plain-client',
        password: 'client-secret-1',
        type: 'client',
        projectId,
      },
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
    bootstrapDev = list.data.users.find((user) => user.login === DEV_LOGIN);
  });

  after(async () => {
    if (server) await server.close();
  });

  it('lets Admin create, retype and disable another Dev', async () => {
    const created = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: adminCookie,
      body: { login: 'admin-dev', password: 'password1', type: 'dev' },
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.data.user.type, 'dev');

    const retyped = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'admin' },
    });
    assert.equal(retyped.response.status, 200);
    assert.equal(retyped.data.user.type, 'admin');

    const promoted = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'dev' },
    });
    assert.equal(promoted.response.status, 200);

    const disabled = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { active: false },
    });
    assert.equal(disabled.response.status, 200);
    assert.equal(disabled.data.user.active, false);

    const removed = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(removed.response.status, 200);
  });

  it('lets Admin read publish status', async () => {
    const status = await request(server.base, '/api/admin/publish/status', { cookie: adminCookie });
    assert.equal(status.response.status, 200);
    assert.deepEqual(status.data, { pending: [] });
  });

  it('returns permissions from GET /api/auth/me', async () => {
    const adminMe = await request(server.base, '/api/auth/me', { cookie: adminCookie });
    assert.equal(adminMe.response.status, 200);
    assert.deepEqual([...adminMe.data.permissions].sort(), ['ai', 'projects', 'users']);

    const clientMe = await request(server.base, '/api/auth/me', { cookie: clientCookie });
    assert.equal(clientMe.response.status, 200);
    assert.deepEqual(clientMe.data.permissions, []);
  });

  it('gives Client 403 on projects, models, types, products, users, AI and publish status', async () => {
    const missing = randomUUID();
    const routes = [
      { method: 'GET', path: '/api/admin/projects' },
      { method: 'GET', path: `/api/admin/projects/${projectId}/models` },
      { method: 'GET', path: `/api/admin/projects/${projectId}/types` },
      { method: 'GET', path: `/api/admin/projects/${projectId}/dialogue` },
      { method: 'GET', path: `/api/admin/projects/${projectId}/dialogue/need-keys` },
      { method: 'POST', path: `/api/admin/projects/${projectId}/dialogue/questions`, body: { id: 'Q-01', text: 'Nope', phase: 'situation' } },
      { method: 'PUT', path: `/api/admin/projects/${projectId}/dialogue/questions/Q-01`, body: { text: 'Nope' } },
      { method: 'GET', path: `/api/admin/projects/${projectId}/products` },
      { method: 'GET', path: '/api/admin/users' },
      { method: 'GET', path: '/api/admin/ai' },
      { method: 'GET', path: '/api/admin/publish/status' },
      { method: 'POST', path: '/api/admin/projects', body: { name: 'Nope' } },
      { method: 'GET', path: `/api/admin/projects/${missing}/models` },
    ];
    for (const route of routes) {
      const denied = await request(server.base, route.path, {
        method: route.method,
        body: route.body,
        cookie: clientCookie,
      });
      assert.equal(denied.response.status, 403, `${route.method} ${route.path}`);
    }
  });

  it('blocks disabling or demoting the last active Dev and the actor themself', async () => {
    const selfDisable = await request(server.base, `/api/admin/users/${adminUser.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { active: false },
    });
    assert.equal(selfDisable.response.status, 409);

    const selfDemote = await request(server.base, `/api/admin/users/${adminUser.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'client' },
    });
    assert.equal(selfDemote.response.status, 409);

    const lastDisable = await request(server.base, `/api/admin/users/${bootstrapDev.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { active: false },
    });
    assert.equal(lastDisable.response.status, 409);
    assert.match(lastDisable.data.error, /last active Dev/);

    const lastDemote = await request(server.base, `/api/admin/users/${bootstrapDev.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'admin' },
    });
    assert.equal(lastDemote.response.status, 409);
    assert.match(lastDemote.data.error, /last active Dev/);
  });

  it('attaches a project only to a Client and rejects a missing project', async () => {
    const adminProject = await request(server.base, `/api/admin/users/${adminUser.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { projectId },
    });
    assert.equal(adminProject.response.status, 400);
    assert.equal(adminProject.data.error, 'Only a Client can be attached to a project');

    const missing = await request(server.base, `/api/admin/users/${clientUser.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { projectId: randomUUID() },
    });
    assert.equal(missing.response.status, 400);
    assert.equal(missing.data.error, 'This project does not exist');
  });

  it('clears a Client project when that project is deleted, and when the Client becomes staff', async () => {
    const extra = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: adminCookie,
      body: { name: 'Temp studio' },
    });
    assert.equal(extra.response.status, 201);

    const assigned = await request(server.base, `/api/admin/users/${clientUser.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { projectId: extra.data.project.id },
    });
    assert.equal(assigned.response.status, 200);
    assert.equal(assigned.data.user.projectId, extra.data.project.id);

    const promoted = await request(server.base, `/api/admin/users/${clientUser.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'admin' },
    });
    assert.equal(promoted.response.status, 200);
    assert.equal(promoted.data.user.projectId, null);

    const restored = await request(server.base, `/api/admin/users/${clientUser.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'client', projectId: extra.data.project.id },
    });
    assert.equal(restored.response.status, 200);
    assert.equal(restored.data.user.projectId, extra.data.project.id);

    const deleted = await request(server.base, `/api/admin/projects/${extra.data.project.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(deleted.response.status, 200);

    const list = await request(server.base, '/api/admin/users', { cookie: adminCookie });
    const stored = list.data.users.find((user) => user.id === clientUser.id);
    assert.equal(stored.projectId, null);

    const again = await login(server.base, 'plain-client', 'client-secret-1', 'client');
    assert.equal(again.response.status, 200);
    clientCookie = again.cookie;
  });
});

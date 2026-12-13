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

async function startServer() {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-projects-'));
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
  if (text) data = JSON.parse(text);
  return { response, data, cookie: cookieFrom(response) };
}

async function login(base, loginName, password) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password },
  });
}

describe('projects and client assignment', () => {
  let server;
  let devCookie;

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
  });

  after(async () => {
    if (server) await server.close();
  });

  it('lets Dev create, rename and delete one project, and rejects a duplicate name', async () => {
    const anonymous = await request(server.base, '/api/admin/projects');
    assert.equal(anonymous.response.status, 401);

    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'North office' },
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.data.project.name, 'North office');

    const duplicate = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'north office' },
    });
    assert.equal(duplicate.response.status, 409);

    const renamed = await request(server.base, `/api/admin/projects/${created.data.project.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { name: 'South office' },
    });
    assert.equal(renamed.response.status, 200);
    assert.equal(renamed.data.project.name, 'South office');

    const removed = await request(server.base, `/api/admin/projects/${created.data.project.id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);
  });

  it('attaches a client to one project or to none, and clears the link when the project is deleted', async () => {
    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Studio' },
    });
    const other = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Warehouse' },
    });
    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'client-one', password: 'password1', type: 'client', projectId: project.data.project.id },
    });
    assert.equal(client.response.status, 201);
    assert.equal(client.data.user.projectId, project.data.project.id);

    const second = await request(server.base, `/api/admin/users/${client.data.user.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { projectId: other.data.project.id },
    });
    assert.equal(second.response.status, 200);
    assert.equal(second.data.user.projectId, other.data.project.id);

    const none = await request(server.base, `/api/admin/users/${client.data.user.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { projectId: null },
    });
    assert.equal(none.response.status, 200);
    assert.equal(none.data.user.projectId, null);

    const admin = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'boss-one', password: 'password1', type: 'admin', projectId: project.data.project.id },
    });
    assert.equal(admin.response.status, 400);

    const attached = await request(server.base, `/api/admin/users/${client.data.user.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { projectId: project.data.project.id },
    });
    assert.equal(attached.response.status, 200);

    const deleted = await request(server.base, `/api/admin/projects/${project.data.project.id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(deleted.response.status, 200);

    const list = await request(server.base, '/api/admin/users', { cookie: devCookie });
    const stored = list.data.users.find((user) => user.login === 'client-one');
    assert.equal(stored.projectId, null);
  });
});

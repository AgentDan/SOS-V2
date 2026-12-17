import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

async function startServer() {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-types-'));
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
    dbName,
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
  if (cookie) headers.Cookie = `sos_session=${cookie}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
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
      data = { error: text };
    }
  }
  return { response, data, cookie: cookieFrom(response) };
}

async function login(base, loginName, password) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password },
  });
}

function typesPath(projectId, typeId) {
  const root = `/api/admin/projects/${projectId}/types`;
  return typeId ? `${root}/${typeId}` : root;
}

describe('types', () => {
  let server;
  let devCookie;
  let clientCookie;

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'client-types', password: 'password1', type: 'client' },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await login(server.base, 'client-types', 'password1');
    assert.equal(signedIn.response.status, 200);
    clientCookie = signedIn.cookie;
  });

  after(async () => {
    if (server) await server.close();
  });

  async function makeProject(name) {
    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name },
    });
    assert.equal(created.response.status, 201);
    return created.data.project.id;
  }

  it('creates a type, keeps the name unique per project, and deletes an unused one', async () => {
    const projectId = await makeProject('Type studio');
    const otherId = await makeProject('Other type studio');
    const missing = await request(server.base, typesPath(randomUUID()), { cookie: devCookie });
    assert.equal(missing.response.status, 404);
    assert.equal(missing.data.error, 'Project not found');

    const empty = await request(server.base, typesPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: { name: '  ' },
    });
    assert.equal(empty.response.status, 400);
    assert.equal(empty.data.field, 'name');

    const created = await request(server.base, typesPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.data.type.name, 'Desk');
    assert.equal(created.data.type.createdBy, DEV_LOGIN);
    assert.equal(Object.hasOwn(created.data.type, 'nameKey'), false);

    const duplicate = await request(server.base, typesPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'desk' },
    });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.data.field, 'name');

    const elsewhere = await request(server.base, typesPath(otherId), {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    assert.equal(elsewhere.response.status, 201);

    const listed = await request(server.base, typesPath(projectId), { cookie: devCookie });
    assert.deepEqual(listed.data.types.map((type) => type.name), ['Desk']);

    const removed = await request(server.base, typesPath(projectId, created.data.type.id), {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 204);
    const again = await request(server.base, typesPath(projectId, created.data.type.id), {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(again.response.status, 404);

    const projects = await request(server.base, '/api/admin/projects', { cookie: devCookie });
    const project = projects.data.projects.find((item) => item.id === otherId);
    assert.equal(project.counts.types, 1);
  });

  it('refuses to delete a type that products use', async () => {
    const projectId = await makeProject('Used types');
    const created = await request(server.base, typesPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Lamp' },
    });
    assert.equal(created.response.status, 201);
    const product = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: { sku: 'LAMP-1', name: 'Lamp', type: 'lamp', priceEur: 10 },
    });
    assert.equal(product.response.status, 201);
    const blocked = await request(server.base, typesPath(projectId, created.data.type.id), {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(blocked.response.status, 409);
    assert.equal(blocked.data.error, 'This type is used by 1 product(s): LAMP-1');
  });

  it('refuses a client and removes types with the project', async () => {
    const projectId = await makeProject('Closed types');
    const paths = [
      ['GET', typesPath(projectId)],
      ['POST', typesPath(projectId)],
      ['DELETE', typesPath(projectId, randomUUID())],
    ];
    for (const [method, pathname] of paths) {
      const denied = await request(server.base, pathname, {
        method,
        cookie: clientCookie,
        body: method === 'POST' ? { name: 'Nope' } : undefined,
      });
      assert.equal(denied.response.status, 403, `${method} ${pathname}`);
    }

    const created = await request(server.base, typesPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Shelf' },
    });
    assert.equal(created.response.status, 201);
    const removed = await request(server.base, `/api/admin/projects/${projectId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);
    const direct = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await direct.connect();
    const left = await direct.db(server.dbName).collection('types').countDocuments({ projectId });
    await direct.close();
    assert.equal(left, 0);
  });
});

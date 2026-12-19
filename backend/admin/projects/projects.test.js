import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createMemoryStorage } from '../../storage/memory.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

async function startServer(storage) {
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
    storage,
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

async function request(base, pathname, { method = 'GET', body, cookie, raw = false } = {}) {
  const headers = {};
  if (raw) headers['Content-Type'] = 'application/json';
  else if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = `sos_session=${cookie}`;
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers,
    body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = null;
  if (text) data = JSON.parse(text);
  return { response, data, cookie: cookieFrom(response) };
}

async function login(base, loginName, password) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password, app: 'admin' },
  });
}

describe('projects and client assignment', () => {
  let server;
  let devCookie;

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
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

function glbFromJson(json) {
  const jsonBytes = Buffer.from(JSON.stringify(json));
  const pad = (4 - (jsonBytes.length % 4)) % 4;
  const jsonChunk = Buffer.concat([jsonBytes, Buffer.alloc(pad, 0x20)]);
  const total = 12 + 8 + jsonChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.writeUInt32LE(jsonChunk.length, 0);
  chunkHeader.writeUInt32LE(0x4e4f534a, 4);
  return Buffer.concat([header, chunkHeader, jsonChunk]);
}

function cube() {
  return glbFromJson({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ componentType: 5126, count: 1, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 1] }],
  });
}

describe('project export and import', () => {
  let server;
  let devCookie;

  before(async () => {
    server = await startServer(createMemoryStorage());
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
  });

  after(async () => {
    if (server) await server.close();
  });

  it('exports a project file and loads it back as a new project', async () => {
    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'North office' },
    });
    assert.equal(created.response.status, 201);
    const projectId = created.data.project.id;

    const type = await request(server.base, `/api/admin/projects/${projectId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    assert.equal(type.response.status, 201);

    const query = new URLSearchParams({ name: 'Oak desk', filename: 'oak.glb' });
    const uploaded = await fetch(`${server.base}/api/admin/projects/${projectId}/models?${query}`, {
      method: 'POST',
      headers: {
        Cookie: `sos_session=${devCookie}`,
        'Content-Type': 'model/gltf-binary',
      },
      body: cube(),
    });
    assert.equal(uploaded.status, 201);
    const model = await uploaded.json();

    const product = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-1',
        name: 'Oak desk',
        typeId: type.data.type.id,
        priceEur: 189.5,
        modelId: model.model.id,
        useZoneDepthMm: 80,
      },
    });
    assert.equal(product.response.status, 201);

    const question = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions`, {
      method: 'POST',
      cookie: devCookie,
      body: { id: 'Q1', text: 'How many people work here?', phase: 'situation' },
    });
    assert.equal(question.response.status, 201);

    const exported = await request(server.base, `/api/admin/projects/${projectId}/export`, {
      cookie: devCookie,
    });
    assert.equal(exported.response.status, 200);
    assert.equal(exported.data.format, 'sos-project');
    assert.equal(exported.data.project.name, 'North office');
    assert.equal(exported.data.types.length, 1);
    assert.equal(exported.data.products[0].sku, 'DESK-1');
    assert.equal(exported.data.models.length, 1);
    assert.ok(exported.data.models[0].fileBase64);
    assert.equal(exported.data.questions[0].id, 'Q1');

    const loaded = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(exported.data),
    });
    assert.equal(loaded.response.status, 201);
    assert.equal(loaded.data.project.name, 'North office 2');

    const copyId = loaded.data.project.id;
    const types = await request(server.base, `/api/admin/projects/${copyId}/types`, { cookie: devCookie });
    const products = await request(server.base, `/api/admin/projects/${copyId}/products`, { cookie: devCookie });
    const models = await request(server.base, `/api/admin/projects/${copyId}/models`, { cookie: devCookie });
    const dialogue = await request(server.base, `/api/admin/projects/${copyId}/dialogue`, { cookie: devCookie });
    assert.equal(types.data.types[0].name, 'Desk');
    assert.equal(products.data.products[0].sku, 'DESK-1');
    assert.equal(products.data.products[0].model.name, 'Oak desk');
    assert.equal(models.data.models[0].name, 'Oak desk');
    assert.equal(dialogue.data.questions[0].id, 'Q1');
  });

  it('rejects a file that is not a project export', async () => {
    const loaded = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify({ hello: true }),
    });
    assert.equal(loaded.response.status, 400);
    assert.equal(loaded.data.error, 'This is not a project file');
  });
});

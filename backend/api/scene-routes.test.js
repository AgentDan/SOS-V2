import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../app.js';
import { createMemoryStorage } from '../storage/memory.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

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

async function startServer() {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-scene-'));
  const dbName = `sos_test_${randomBytes(4).toString('hex')}`;
  const app = await createApp({
    sessionDir,
    mongoUri: TEST_MONGO_URI,
    mongoDbName: dbName,
    devLogin: DEV_LOGIN,
    devPassword: DEV_PASSWORD,
    clearDevPassword: false,
    serveStatic: false,
    storage: createMemoryStorage(),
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

async function request(base, pathname, { method = 'GET', body, cookie, raw = false } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = `sos_session=${cookie}`;
  let payload;
  if (raw) {
    headers['Content-Type'] = 'model/gltf-binary';
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const response = await fetch(`${base}${pathname}`, { method, headers, body: payload });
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

async function login(base, loginName, password, app) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password, app },
  });
}

describe('client scene models', () => {
  let server;
  let devCookie;
  const modelFile = cube();

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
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

  async function makeProduct(projectId, sku) {
    const type = await request(server.base, `/api/admin/projects/${projectId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: `${sku} type` },
    });
    assert.equal(type.response.status, 201);
    const uploaded = await request(
      server.base,
      `/api/admin/projects/${projectId}/models?${new URLSearchParams({ name: sku, filename: `${sku}.glb` })}`,
      { method: 'POST', cookie: devCookie, raw: true, body: modelFile },
    );
    assert.equal(uploaded.response.status, 201);
    const product = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku,
        name: { ru: sku, en: sku, sr: sku },
        typeId: type.data.type.id,
        priceEur: 10,
        modelId: uploaded.data.model.id,
      },
    });
    assert.equal(product.response.status, 201);
    return product.data.product;
  }

  async function bindClient(loginName, projectId) {
    const created = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: loginName, password: 'password1', type: 'client', projectId },
    });
    assert.equal(created.response.status, 201);
    const signedIn = await login(server.base, loginName, 'password1', 'client');
    assert.equal(signedIn.response.status, 200);
    return signedIn.cookie;
  }

  it('returns 401 without a session and 403 for a non-client role', async () => {
    const anonymous = await fetch(`${server.base}/api/scene/models/desk-a/file`);
    assert.equal(anonymous.status, 401);

    const staff = await fetch(`${server.base}/api/scene/models/desk-a/file`, {
      headers: { Cookie: `sos_session=${devCookie}` },
    });
    assert.equal(staff.status, 403);
  });

  it('returns 404 for a product from another project', async () => {
    const ownId = await makeProject('Scene own');
    const foreignId = await makeProject('Scene foreign');
    const foreign = await makeProduct(foreignId, 'FOREIGN-1');
    const cookie = await bindClient('scene-foreign-client', ownId);

    const missing = await fetch(`${server.base}/api/scene/models/${foreign.id}/file`, {
      headers: { Cookie: `sos_session=${cookie}` },
    });
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: 'Model not found' });
  });

  it('returns the product model bytes as model/gltf-binary', async () => {
    const projectId = await makeProject('Scene own file');
    const product = await makeProduct(projectId, 'DESK-A');
    const cookie = await bindClient('scene-file-client', projectId);

    const file = await fetch(`${server.base}/api/scene/models/${product.id}/file`, {
      headers: { Cookie: `sos_session=${cookie}` },
    });
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'model/gltf-binary');
    assert.equal(file.headers.get('cache-control'), 'private, max-age=60');
    const bytes = Buffer.from(await file.arrayBuffer());
    assert.equal(bytes.length, modelFile.length);
    assert.equal(bytes.equals(modelFile), true);
  });
});

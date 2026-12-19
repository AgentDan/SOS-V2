import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createStorage } from '../../storage/index.js';
import { createMemoryStorage } from '../../storage/memory.js';
import { createModelsStore } from './store.js';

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

function cube(min, max) {
  return glbFromJson({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ componentType: 5126, count: 1, type: 'VEC3', min, max }],
  });
}

function watch(storage) {
  const puts = [];
  const removes = [];
  const signed = [];
  const put = storage.put.bind(storage);
  const remove = storage.remove.bind(storage);
  const signedGetUrl = storage.signedGetUrl.bind(storage);
  storage.put = async (key, buffer, type) => {
    puts.push(key);
    return put(key, buffer, type);
  };
  storage.remove = async (key) => {
    removes.push(key);
    return remove(key);
  };
  storage.signedGetUrl = async (key, seconds) => {
    signed.push(seconds);
    return signedGetUrl(key, seconds);
  };
  return { puts, removes, signed };
}

async function startServer(storage) {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-models-'));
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

function upload(base, projectId, cookie, buffer, name) {
  const query = new URLSearchParams({ name, filename: `${name}.glb` });
  return request(base, `/api/admin/projects/${projectId}/models?${query}`, {
    method: 'POST',
    cookie,
    raw: true,
    body: buffer,
  });
}

describe('model cards', () => {
  let server;
  let devCookie;
  let clientCookie;
  let storage;
  let trace;
  const unit = cube([0, 0, 0], [1, 1, 1]);
  const wide = cube([0, 0, 0], [2, 1, 1]);
  const pair = cube([0, 0, 0], [1, 1, 0.5]);

  before(async () => {
    storage = createMemoryStorage();
    trace = watch(storage);
    server = await startServer(storage);
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'client-models', password: 'password1', type: 'client' },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await login(server.base, 'client-models', 'password1', 'client');
    assert.equal(signedIn.response.status, 200);
    clientCookie = signedIn.cookie;
  });

  after(async () => {
    if (server) await server.close();
  });

  it('uploads a model, keeps one file for the same bytes, and rejects a bad or huge file', async () => {
    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Model studio' },
    });
    const projectId = project.data.project.id;
    const missing = await request(server.base, `/api/admin/projects/${randomUUID()}/models`, { cookie: devCookie });
    assert.equal(missing.response.status, 404);
    assert.equal(missing.data.error, 'Project not found');

    const anonymous = await request(server.base, `/api/admin/projects/${projectId}/models`);
    assert.equal(anonymous.response.status, 401);

    const created = await upload(server.base, projectId, devCookie, unit, 'Chair');
    assert.equal(created.response.status, 201);
    assert.equal(created.data.model.name, 'Chair');
    assert.deepEqual(created.data.model.sizeMm, { x: 1000, y: 1000, z: 1000 });
    assert.equal(Object.hasOwn(created.data.model, 'fileHash'), false);
    assert.equal(trace.puts.length, 1);

    const again = await upload(server.base, projectId, devCookie, unit, 'Chair copy');
    assert.equal(again.response.status, 201);
    assert.equal(trace.puts.length, 1);

    const duplicate = await upload(server.base, projectId, devCookie, unit, 'chair');
    assert.equal(duplicate.response.status, 409);

    const broken = await upload(server.base, projectId, devCookie, Buffer.from('hello'), 'Broken');
    assert.equal(broken.response.status, 422);
    assert.equal(broken.data.error, 'Not a GLB file');

    const huge = await upload(server.base, projectId, devCookie, Buffer.alloc(25 * 1024 * 1024 + 1), 'Huge');
    assert.equal(huge.response.status, 413);
    assert.equal(huge.data.error, 'Model is too large (max 25 MB)');

    const link = await request(server.base, `/api/admin/projects/${projectId}/models/${created.data.model.id}/url`, {
      cookie: devCookie,
    });
    assert.equal(link.response.status, 200);
    assert.equal(typeof link.data.url, 'string');
    assert.equal(trace.signed.at(-1), 300);

    const file = await fetch(`${server.base}/api/admin/projects/${projectId}/models/${created.data.model.id}/file`, {
      headers: { Cookie: `sos_session=${devCookie}` },
    });
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'model/gltf-binary');
    assert.equal((await file.arrayBuffer()).byteLength, unit.length);
  });

  it('refuses a client on every model route', async () => {
    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Closed studio' },
    });
    const projectId = project.data.project.id;
    const paths = [
      ['GET', `/api/admin/projects/${projectId}/models`],
      ['POST', `/api/admin/projects/${projectId}/models?name=Nope`],
      ['PUT', `/api/admin/projects/${projectId}/models/missing/file`],
      ['PATCH', `/api/admin/projects/${projectId}/models/missing`],
      ['DELETE', `/api/admin/projects/${projectId}/models/missing`],
      ['GET', `/api/admin/projects/${projectId}/models/missing/url`],
      ['GET', `/api/admin/projects/${projectId}/models/missing/file`],
    ];
    for (const [method, pathname] of paths) {
      const denied = await request(server.base, pathname, {
        method,
        cookie: clientCookie,
        body: method === 'PATCH' ? { name: 'Nope' } : undefined,
        raw: method === 'POST' || method === 'PUT',
      });
      assert.equal(denied.response.status, 403, `${method} ${pathname}`);
    }
  });

  it('deletes an unused file on replace, card delete, and project delete', async () => {
    const first = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Replace studio' },
    });
    const second = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Shared studio' },
    });
    const projectId = first.data.project.id;
    const otherId = second.data.project.id;
    const before = trace.removes.length;

    const chair = await upload(server.base, projectId, devCookie, pair, 'Shared chair');
    const copy = await upload(server.base, otherId, devCookie, pair, 'Shared chair');
    assert.equal(chair.response.status, 201);
    assert.equal(copy.response.status, 201);
    const sharedKey = trace.puts.at(-1);

    const replaced = await request(
      server.base,
      `/api/admin/projects/${projectId}/models/${chair.data.model.id}/file?filename=wide.glb`,
      { method: 'PUT', cookie: devCookie, raw: true, body: wide },
    );
    assert.equal(replaced.response.status, 200);
    assert.deepEqual(replaced.data.model.sizeMm, { x: 2000, y: 1000, z: 1000 });
    assert.equal(trace.removes.includes(sharedKey), false);

    const removedCard = await request(server.base, `/api/admin/projects/${otherId}/models/${copy.data.model.id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removedCard.response.status, 204);
    assert.equal(trace.removes.includes(sharedKey), true);

    const solo = await upload(server.base, projectId, devCookie, pair, 'Solo chair');
    const soloKey = trace.puts.at(-1);
    const deletedProject = await request(server.base, `/api/admin/projects/${projectId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(deletedProject.response.status, 200);
    assert.equal(trace.removes.includes(soloKey), true);
    assert.ok(trace.removes.length > before);
  });

  it('copies model cards without copying the file', async () => {
    const source = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Source studio' },
    });
    const target = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Target studio' },
    });
    const uploaded = await upload(server.base, source.data.project.id, devCookie, wide, 'Desk');
    assert.equal(uploaded.response.status, 201);
    const puts = trace.puts.length;

    const direct = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await direct.connect();
    const store = createModelsStore(direct.db(server.dbName).collection('models'));
    const copies = await store.cloneProject(source.data.project.id, target.data.project.id);
    await direct.close();

    assert.equal(copies.length, 1);
    assert.notEqual(copies[0].id, uploaded.data.model.id);
    assert.equal(copies[0].projectId, target.data.project.id);
    assert.equal(trace.puts.length, puts);

    const listed = await request(server.base, `/api/admin/projects/${target.data.project.id}/models`, {
      cookie: devCookie,
    });
    assert.equal(listed.data.models.length, 1);
    assert.equal(listed.data.models[0].name, 'Desk');
    assert.equal(Object.hasOwn(listed.data.models[0], 'fileHash'), false);
  });
});

describe('model storage off', () => {
  it('answers 503 when storage is not configured', async () => {
    const server = await startServer(createStorage({}));
    try {
      const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
      const project = await request(server.base, '/api/admin/projects', {
        method: 'POST',
        cookie: dev.cookie,
        body: { name: 'Offline studio' },
      });
      const listed = await request(server.base, `/api/admin/projects/${project.data.project.id}/models`, {
        cookie: dev.cookie,
      });
      assert.equal(listed.response.status, 503);
      assert.equal(listed.data.error, 'Storage is not configured');
      const created = await upload(server.base, project.data.project.id, dev.cookie, cube([0, 0, 0], [1, 1, 1]), 'Chair');
      assert.equal(created.response.status, 503);
      assert.equal(created.data.error, 'Storage is not configured');
    } finally {
      await server.close();
    }
  });
});

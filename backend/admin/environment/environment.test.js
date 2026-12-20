import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createStorage } from '../../storage/index.js';
import { createMemoryStorage } from '../../storage/memory.js';
import { readGlbSize } from '../models/glb.js';
import { createEnvironmentStore } from './store.js';
import { createProjectsStore } from '../projects/store.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const DEFAULT_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/default-environment.glb');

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
    signed.push({ key, seconds });
    return signedGetUrl(key, seconds);
  };
  return { puts, removes, signed };
}

async function startServer(storage, dbName = `sos_test_${randomBytes(4).toString('hex')}`) {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-environment-'));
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
    async close({ drop = true } = {}) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      if (app.locals.closeMongo) await app.locals.closeMongo();
      if (drop) {
        const cleaner = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
        await cleaner.connect();
        await cleaner.db(dbName).dropDatabase();
        await cleaner.close();
      }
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

function replaceFile(base, projectId, cookie, buffer, filename) {
  const query = new URLSearchParams({ filename });
  return request(base, `/api/admin/projects/${projectId}/environment/file?${query}`, {
    method: 'PUT',
    cookie,
    raw: true,
    body: buffer,
  });
}

describe('default environment file', () => {
  it('is readable and measures 6000 × 20 × 6000 mm', () => {
    const buffer = fs.readFileSync(DEFAULT_FILE);
    assert.deepEqual(readGlbSize(buffer), { x: 6000, y: 20, z: 6000 });
  });
});

describe('project environment', () => {
  let server;
  let devCookie;
  let clientCookie;
  let storage;
  let trace;
  const custom = cube([0, 0, 0], [2, 1, 1]);
  const defaultHash = createHash('sha256').update(fs.readFileSync(DEFAULT_FILE)).digest('hex');
  const defaultKey = `environments/${defaultHash}.glb`;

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
      body: { login: 'client-environment', password: 'password1', type: 'client' },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await login(server.base, 'client-environment', 'password1', 'client');
    assert.equal(signedIn.response.status, 200);
    clientCookie = signedIn.cookie;
  });

  after(async () => {
    if (server) await server.close();
  });

  it('attaches the default model to a new project and leaves a second attach unchanged', async () => {
    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Default floor' },
    });
    assert.equal(project.response.status, 201);
    const projectId = project.data.project.id;

    const first = await request(server.base, `/api/admin/projects/${projectId}/environment`, { cookie: devCookie });
    assert.equal(first.response.status, 200);
    assert.equal(first.data.environment.isDefault, true);
    assert.equal(first.data.environment.originalFileName, 'default-environment.glb');
    assert.deepEqual(first.data.environment.sizeMm, { x: 6000, y: 20, z: 6000 });
    assert.equal(first.data.environment.uploadedBy, 'system');
    assert.equal(Object.hasOwn(first.data.environment, 'fileHash'), false);
    assert.equal(first.data.environment.lighting.ambient.intensity, 0.92);
    assert.equal(first.data.environment.lighting.sun.intensity, 0.72);
    assert.deepEqual(first.data.environment.lighting.extras, []);
    assert.equal(first.data.environment.surroundings.background, '#e7eef3');

    const second = await request(server.base, `/api/admin/projects/${projectId}/environment`, { cookie: devCookie });
    assert.equal(second.data.environment.updatedAt, first.data.environment.updatedAt);

    const missing = await request(server.base, `/api/admin/projects/${randomUUID()}/environment`, { cookie: devCookie });
    assert.equal(missing.response.status, 404);
    assert.equal(missing.data.error, 'Project not found');

    const anonymous = await request(server.base, `/api/admin/projects/${projectId}/environment`);
    assert.equal(anonymous.response.status, 401);

    const link = await request(server.base, `/api/admin/projects/${projectId}/environment/url`, { cookie: devCookie });
    assert.equal(link.response.status, 200);
    assert.equal(typeof link.data.url, 'string');
    assert.equal(trace.signed.at(-1).seconds, 300);
    assert.equal(trace.signed.at(-1).key, defaultKey);

    const file = await fetch(`${server.base}/api/admin/projects/${projectId}/environment/file`, {
      headers: { Cookie: `sos_session=${devCookie}` },
    });
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'model/gltf-binary');
    assert.equal((await file.arrayBuffer()).byteLength, fs.readFileSync(DEFAULT_FILE).length);
  });

  it('replaces the file, rejects a bad file, and restores the default', async () => {
    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Replace floor' },
    });
    const projectId = project.data.project.id;

    const broken = await replaceFile(server.base, projectId, devCookie, Buffer.from('hello'), 'broken.glb');
    assert.equal(broken.response.status, 422);
    assert.equal(broken.data.error, 'Not a GLB file');

    const replaced = await replaceFile(server.base, projectId, devCookie, custom, 'room.glb');
    assert.equal(replaced.response.status, 200);
    assert.equal(replaced.data.environment.isDefault, false);
    assert.equal(replaced.data.environment.originalFileName, 'room.glb');
    assert.deepEqual(replaced.data.environment.sizeMm, { x: 2000, y: 1000, z: 1000 });
    assert.equal(replaced.data.environment.uploadedBy, DEV_LOGIN);

    const restored = await request(server.base, `/api/admin/projects/${projectId}/environment/restore-default`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(restored.response.status, 200);
    assert.equal(restored.data.environment.isDefault, true);
    assert.equal(restored.data.environment.originalFileName, 'default-environment.glb');
    assert.deepEqual(restored.data.environment.sizeMm, { x: 6000, y: 20, z: 6000 });
  });

  it('keeps the shared default file until the last project stops using it', async () => {
    const isolatedStorage = createMemoryStorage();
    const isolated = watch(isolatedStorage);
    const isolatedServer = await startServer(isolatedStorage);
    try {
      const dev = await login(isolatedServer.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
      const first = await request(isolatedServer.base, '/api/admin/projects', {
        method: 'POST',
        cookie: dev.cookie,
        body: { name: 'Shared floor A' },
      });
      const second = await request(isolatedServer.base, '/api/admin/projects', {
        method: 'POST',
        cookie: dev.cookie,
        body: { name: 'Shared floor B' },
      });
      const firstId = first.data.project.id;
      const secondId = second.data.project.id;
      assert.equal(isolated.puts.filter((key) => key === defaultKey).length, 1);

      const replaced = await replaceFile(isolatedServer.base, firstId, dev.cookie, custom, 'custom.glb');
      assert.equal(replaced.response.status, 200);
      assert.equal(isolated.removes.includes(defaultKey), false);

      const replacedOther = await replaceFile(isolatedServer.base, secondId, dev.cookie, custom, 'custom.glb');
      assert.equal(replacedOther.response.status, 200);
      assert.equal(isolated.removes.includes(defaultKey), true);
    } finally {
      await isolatedServer.close();
    }
  });

  it('deletes the environment record with the project', async () => {
    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Delete floor' },
    });
    const projectId = project.data.project.id;
    const removed = await request(server.base, `/api/admin/projects/${projectId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);

    const direct = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await direct.connect();
    const store = createEnvironmentStore(direct.db(server.dbName).collection('environments'));
    const leftover = await store.get(projectId);
    await direct.close();
    assert.equal(leftover, null);
  });

  it('lets a bound client download the project environment file', async () => {
    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Client floor' },
    });
    assert.equal(project.response.status, 201);
    const projectId = project.data.project.id;

    const unbound = await fetch(`${server.base}/api/environment/file`, {
      headers: { Cookie: `sos_session=${clientCookie}` },
    });
    assert.equal(unbound.status, 409);
    assert.deepEqual(await unbound.json(), { error: 'Пользователь не привязан к проекту' });

    const created = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: {
        login: 'client-environment-bound',
        password: 'password1',
        type: 'client',
        projectId,
      },
    });
    assert.equal(created.response.status, 201);
    const signedIn = await login(server.base, 'client-environment-bound', 'password1', 'client');
    assert.equal(signedIn.response.status, 200);

    const anonymous = await fetch(`${server.base}/api/environment/file`);
    assert.equal(anonymous.status, 401);

    const staff = await fetch(`${server.base}/api/environment/file`, {
      headers: { Cookie: `sos_session=${devCookie}` },
    });
    assert.equal(staff.status, 403);

    const file = await fetch(`${server.base}/api/environment/file`, {
      headers: { Cookie: `sos_session=${signedIn.cookie}` },
    });
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'model/gltf-binary');
    assert.equal((await file.arrayBuffer()).byteLength, fs.readFileSync(DEFAULT_FILE).length);

    const replaced = await replaceFile(server.base, projectId, devCookie, custom, 'custom.glb');
    assert.equal(replaced.response.status, 200);
    const customFile = await fetch(`${server.base}/api/environment/file`, {
      headers: { Cookie: `sos_session=${signedIn.cookie}` },
    });
    assert.equal(customFile.status, 200);
    assert.equal((await customFile.arrayBuffer()).byteLength, custom.length);

    const settings = await fetch(`${server.base}/api/environment`, {
      headers: { Cookie: `sos_session=${signedIn.cookie}` },
    });
    assert.equal(settings.status, 200);
    const settingsBody = await settings.json();
    assert.equal(settingsBody.lighting.ambient.intensity, 0.92);
    assert.equal(settingsBody.surroundings.background, '#e7eef3');
  });

  it('saves lighting settings, keeps them after a file replace, and resets them with the default model', async () => {
    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Lit floor' },
    });
    const projectId = project.data.project.id;
    const lighting = {
      ambient: { color: '#ffffff', intensity: 0.4 },
      sun: {
        color: '#ffe0b0',
        intensity: 1.1,
        position: { x: 1, y: 4, z: 2 },
        target: { x: 0, y: 0, z: 0 },
        castShadow: true,
      },
      extras: [{
        id: 'lamp-1',
        type: 'point',
        color: '#ffffff',
        intensity: 0.8,
        position: { x: 0, y: 2.2, z: 0 },
        castShadow: false,
      }],
    };
    const surroundings = {
      background: '#d0d8de',
      exposure: 1.2,
      environmentIntensity: 0.6,
    };

    const saved = await request(server.base, `/api/admin/projects/${projectId}/environment/settings`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { lighting, surroundings },
    });
    assert.equal(saved.response.status, 200);
    assert.equal(saved.data.environment.lighting.ambient.intensity, 0.4);
    assert.equal(saved.data.environment.lighting.extras[0].id, 'lamp-1');
    assert.equal(saved.data.environment.surroundings.background, '#d0d8de');

    const bad = await request(server.base, `/api/admin/projects/${projectId}/environment/settings`, {
      method: 'PATCH',
      cookie: devCookie,
      body: {
        lighting: { ...lighting, ambient: { color: 'white', intensity: 0.4 } },
        surroundings,
      },
    });
    assert.equal(bad.response.status, 400);

    const replaced = await replaceFile(server.base, projectId, devCookie, custom, 'custom.glb');
    assert.equal(replaced.response.status, 200);
    assert.equal(replaced.data.environment.lighting.ambient.intensity, 0.4);
    assert.equal(replaced.data.environment.surroundings.exposure, 1.2);

    const restored = await request(server.base, `/api/admin/projects/${projectId}/environment/restore-default`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(restored.response.status, 200);
    assert.equal(restored.data.environment.lighting.ambient.intensity, 0.92);
    assert.deepEqual(restored.data.environment.lighting.extras, []);
    assert.equal(restored.data.environment.surroundings.background, '#e7eef3');
  });

  it('refuses a client on every environment route', async () => {
    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Closed floor' },
    });
    const projectId = project.data.project.id;
    const paths = [
      ['GET', `/api/admin/projects/${projectId}/environment`],
      ['PUT', `/api/admin/projects/${projectId}/environment/file`],
      ['POST', `/api/admin/projects/${projectId}/environment/restore-default`],
      ['GET', `/api/admin/projects/${projectId}/environment/url`],
      ['GET', `/api/admin/projects/${projectId}/environment/file`],
      ['PATCH', `/api/admin/projects/${projectId}/environment/settings`],
    ];
    for (const [method, pathname] of paths) {
      const denied = await request(server.base, pathname, {
        method,
        cookie: clientCookie,
        raw: method === 'PUT',
        body: method === 'PUT' ? custom : undefined,
      });
      assert.equal(denied.response.status, 403, `${method} ${pathname}`);
    }
  });
});

describe('environment migration', () => {
  it('attaches the default model to a project that has none', async () => {
    const storage = createMemoryStorage();
    const dbName = `sos_test_${randomBytes(4).toString('hex')}`;
    const first = await startServer(storage, dbName);
    let projectId;
    try {
      const direct = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
      await direct.connect();
      const projects = createProjectsStore(direct.db(dbName).collection('projects'));
      const created = await projects.create({ name: 'Legacy floor', createdBy: DEV_LOGIN });
      projectId = created.id;
      await direct.close();
    } finally {
      await first.close({ drop: false });
    }

    const second = await startServer(storage, dbName);
    try {
      const dev = await login(second.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
      const loaded = await request(second.base, `/api/admin/projects/${projectId}/environment`, {
        cookie: dev.cookie,
      });
      assert.equal(loaded.response.status, 200);
      assert.equal(loaded.data.environment.isDefault, true);
    } finally {
      await second.close();
    }
  });
});

describe('environment storage off', () => {
  it('creates a project and answers GET with a null environment', async () => {
    const server = await startServer(createStorage({}));
    try {
      const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
      const project = await request(server.base, '/api/admin/projects', {
        method: 'POST',
        cookie: dev.cookie,
        body: { name: 'Offline floor' },
      });
      assert.equal(project.response.status, 201);
      const loaded = await request(server.base, `/api/admin/projects/${project.data.project.id}/environment`, {
        cookie: dev.cookie,
      });
      assert.equal(loaded.response.status, 200);
      assert.deepEqual(loaded.data, { environment: null });
    } finally {
      await server.close();
    }
  });
});

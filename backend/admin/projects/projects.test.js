import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createStorage } from '../../storage/index.js';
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

function sameTexts(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  const text = typeof value === 'string' ? value : '';
  return { ru: text, en: text, sr: text };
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
        name: sameTexts('Oak desk'),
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
      body: { id: 'Q1', text: sameTexts('How many people work here?'), phase: 'situation' },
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
    assert.equal(exported.data.version, 3);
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

  function questionCard(overrides = {}) {
    const next = {
      text: sameTexts('Which desk?'),
      hint: '',
      why: '',
      phase: 'needs',
      importance: 'medium',
      answerForm: 'buttons',
      freeText: false,
      helpButton: false,
      answers: [],
      rejectNext: 'END',
      ...overrides,
    };
    next.text = sameTexts(next.text);
    next.hint = sameTexts(next.hint);
    next.why = sameTexts(next.why);
    next.answers = (next.answers || []).map((answer) => ({
      ...answer,
      label: sameTexts(answer.label),
      synonyms: sameTexts(answer.synonyms),
    }));
    return next;
  }

  async function uploadModel(projectId, name, filename) {
    const query = new URLSearchParams({ name, filename });
    const uploaded = await fetch(`${server.base}/api/admin/projects/${projectId}/models?${query}`, {
      method: 'POST',
      headers: {
        Cookie: `sos_session=${devCookie}`,
        'Content-Type': 'model/gltf-binary',
      },
      body: cube(),
    });
    assert.equal(uploaded.status, 201);
    return uploaded.json();
  }

  async function listedProjectIds() {
    const list = await request(server.base, '/api/admin/projects', { cookie: devCookie });
    return (list.data.projects || []).map((project) => project.id);
  }

  async function environmentFile(projectId) {
    const response = await fetch(`${server.base}/api/admin/projects/${projectId}/environment/file`, {
      headers: { Cookie: `sos_session=${devCookie}` },
    });
    assert.equal(response.status, 200);
    return Buffer.from(await response.arrayBuffer());
  }

  it('round-trips types, products, Set a model answers and a custom environment', async () => {
    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Round trip' },
    });
    assert.equal(created.response.status, 201);
    const projectId = created.data.project.id;

    const type = await request(server.base, `/api/admin/projects/${projectId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    assert.equal(type.response.status, 201);

    const modelA = await uploadModel(projectId, 'Desk A', 'desk-a.glb');
    const modelB = await uploadModel(projectId, 'Desk B', 'desk-b.glb');

    const productA = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-A',
        name: sameTexts('Straight'),
        typeId: type.data.type.id,
        priceEur: 100,
        modelId: modelA.model.id,
      },
    });
    const productB = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-B',
        name: sameTexts('Corner'),
        typeId: type.data.type.id,
        priceEur: 140,
        modelId: modelB.model.id,
      },
    });
    assert.equal(productA.response.status, 201);
    assert.equal(productB.response.status, 201);

    const question = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions`, {
      method: 'POST',
      cookie: devCookie,
      body: { id: 'Q1', text: sameTexts('Which desk?'), phase: 'needs' },
    });
    assert.equal(question.response.status, 201);
    const saved = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions/Q1`, {
      method: 'PUT',
      cookie: devCookie,
      body: questionCard({
        answers: [
          { id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId: productA.data.product.id, next: 'END' },
          { id: 'a2', label: 'Corner', synonyms: '', does: 'model', productId: productB.data.product.id, next: 'END' },
        ],
      }),
    });
    assert.equal(saved.response.status, 200);

    const lighting = {
      ambient: { color: '#ffffff', intensity: 0.4 },
      sun: {
        color: '#ffe0b0',
        intensity: 1.1,
        position: { x: 1, y: 4, z: 2 },
        target: { x: 0, y: 0, z: 0 },
        castShadow: true,
      },
      extras: [],
    };
    const surroundings = {
      background: '#d0d8de',
      exposure: 1.2,
      environmentIntensity: 0.6,
    };
    const replaced = await fetch(
      `${server.base}/api/admin/projects/${projectId}/environment/file?${new URLSearchParams({ filename: 'room.glb' })}`,
      {
        method: 'PUT',
        headers: {
          Cookie: `sos_session=${devCookie}`,
          'Content-Type': 'model/gltf-binary',
        },
        body: cube(),
      },
    );
    assert.equal(replaced.status, 200);
    const lights = await request(server.base, `/api/admin/projects/${projectId}/environment/settings`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { lighting, surroundings },
    });
    assert.equal(lights.response.status, 200);

    const sourceProducts = await request(server.base, `/api/admin/projects/${projectId}/products`, { cookie: devCookie });
    const sourceIds = sourceProducts.data.products.map((product) => product.id).sort();

    const exported = await request(server.base, `/api/admin/projects/${projectId}/export`, { cookie: devCookie });
    assert.equal(exported.response.status, 200);
    assert.equal(exported.data.version, 3);
    assert.equal(exported.data.questions[0].answers[0].productSku, 'DESK-A');
    assert.equal(exported.data.questions[0].answers[1].productSku, 'DESK-B');
    assert.equal(Object.hasOwn(exported.data.questions[0].answers[0], 'productId'), false);
    assert.equal(exported.data.environment.originalFileName, 'room.glb');
    assert.equal(exported.data.environment.lighting.ambient.intensity, 0.4);
    assert.ok(exported.data.models[0].sha256);
    assert.ok(exported.data.environment.sha256);
    assert.deepEqual(exported.data.counts, { types: 1, models: 2, products: 2, questions: 1 });

    const loaded = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(exported.data),
    });
    assert.equal(loaded.response.status, 201);
    const copyId = loaded.data.project.id;

    const copyProducts = await request(server.base, `/api/admin/projects/${copyId}/products`, { cookie: devCookie });
    const copyBySku = new Map(copyProducts.data.products.map((product) => [product.sku, product]));
    assert.equal(copyBySku.get('DESK-A').name.ru, 'Straight');
    assert.equal(copyBySku.get('DESK-B').name.ru, 'Corner');
    const copyIds = copyProducts.data.products.map((product) => product.id);
    assert.equal(copyIds.some((id) => sourceIds.includes(id)), false);

    const copyDialogue = await request(server.base, `/api/admin/projects/${copyId}/dialogue`, { cookie: devCookie });
    assert.equal(copyDialogue.data.questions[0].answers[0].does, 'model');
    assert.equal(copyDialogue.data.questions[0].answers[0].productId, copyBySku.get('DESK-A').id);
    assert.equal(copyDialogue.data.questions[0].answers[1].productId, copyBySku.get('DESK-B').id);
    assert.notEqual(copyDialogue.data.questions[0].answers[0].productId, productA.data.product.id);
    assert.notEqual(copyDialogue.data.questions[0].answers[1].productId, productB.data.product.id);

    const copyTypes = await request(server.base, `/api/admin/projects/${copyId}/types`, { cookie: devCookie });
    assert.equal(copyTypes.data.types[0].name, 'Desk');

    const copyEnvironment = await request(server.base, `/api/admin/projects/${copyId}/environment`, { cookie: devCookie });
    assert.equal(copyEnvironment.data.environment.originalFileName, 'room.glb');
    assert.equal(copyEnvironment.data.environment.lighting.ambient.intensity, 0.4);
    assert.equal(copyEnvironment.data.environment.surroundings.exposure, 1.2);
    const sourceFile = await environmentFile(projectId);
    const copyFile = await environmentFile(copyId);
    assert.equal(createHash('sha256').update(copyFile).digest('hex'), createHash('sha256').update(sourceFile).digest('hex'));

    const sourceAfter = await request(server.base, `/api/admin/projects/${projectId}/products`, { cookie: devCookie });
    assert.deepEqual(sourceAfter.data.products.map((product) => product.id).sort(), sourceIds);
    assert.equal(sourceAfter.data.products.find((product) => product.sku === 'DESK-A').id, productA.data.product.id);
  });

  it('rejects a damaged v2 file before creating a project', async () => {
    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Checksum source' },
    });
    const projectId = created.data.project.id;
    await uploadModel(projectId, 'Oak desk', 'oak.glb');
    const exported = await request(server.base, `/api/admin/projects/${projectId}/export`, { cookie: devCookie });
    assert.equal(exported.response.status, 200);

    const before = await listedProjectIds();

    const damaged = structuredClone(exported.data);
    const bytes = Buffer.from(damaged.models[0].fileBase64, 'base64');
    bytes[bytes.length - 1] ^= 0xff;
    damaged.models[0].fileBase64 = bytes.toString('base64');
    const badHash = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(damaged),
    });
    assert.equal(badHash.response.status, 400);
    assert.match(badHash.data.error, /damaged/);
    assert.equal(badHash.data.error, `Project file is damaged: ${exported.data.models[0].name} does not match its checksum`);

    const missing = structuredClone(exported.data);
    delete missing.models[0].sha256;
    const noHash = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(missing),
    });
    assert.equal(noHash.response.status, 400);
    assert.equal(noHash.data.error, `Project file is damaged: ${exported.data.models[0].name} has no checksum`);

    const counts = structuredClone(exported.data);
    counts.counts.products = 99;
    const badCounts = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(counts),
    });
    assert.equal(badCounts.response.status, 400);
    assert.equal(badCounts.data.error, 'Project file is damaged: some items are missing');

    assert.deepEqual(await listedProjectIds(), before);
  });

  it('imports a version 1 file without Set a model answers and rejects one that has them', async () => {
    const v1 = {
      format: 'sos-project',
      version: 1,
      project: { name: 'Legacy office' },
      types: [{ id: 't1', name: 'Desk' }],
      models: [],
      products: [],
      questions: [{
        id: 'Q1',
        text: 'How many people work here?',
        hint: '',
        why: '',
        phase: 'situation',
        importance: 'medium',
        answerForm: 'buttons',
        freeText: false,
        helpButton: false,
        answers: [{ id: 'a1', label: 'Skip', synonyms: '', does: 'need', productId: '', next: 'END' }],
        rejectNext: 'END',
      }],
    };
    const loaded = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(v1),
    });
    assert.equal(loaded.response.status, 201);
    const dialogue = await request(server.base, `/api/admin/projects/${loaded.data.project.id}/dialogue`, {
      cookie: devCookie,
    });
    assert.equal(dialogue.data.questions[0].answers[0].does, 'need');

    const before = await listedProjectIds();
    const blocked = {
      ...v1,
      project: { name: 'Legacy models' },
      questions: [{
        ...v1.questions[0],
        answers: [{ id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId: 'old-id', next: 'END' }],
      }],
    };
    const rejected = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(blocked),
    });
    assert.equal(rejected.response.status, 400);
    assert.equal(
      rejected.data.error,
      'This file was made by an older version and has a Set a model answer. Export the project again.',
    );
    assert.deepEqual(await listedProjectIds(), before);
  });

  it('saves a Set a model answer as need when the SKU is missing from the file', async () => {
    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Missing sku' },
    });
    const projectId = created.data.project.id;
    const type = await request(server.base, `/api/admin/projects/${projectId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    const model = await uploadModel(projectId, 'Desk A', 'desk-a.glb');
    const product = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-A',
        name: sameTexts('Straight'),
        typeId: type.data.type.id,
        priceEur: 100,
        modelId: model.model.id,
      },
    });
    await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions`, {
      method: 'POST',
      cookie: devCookie,
      body: { id: 'Q1', text: sameTexts('Which desk?'), phase: 'needs' },
    });
    await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions/Q1`, {
      method: 'PUT',
      cookie: devCookie,
      body: questionCard({
        answers: [
          { id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId: product.data.product.id, next: 'END' },
        ],
      }),
    });
    const exported = await request(server.base, `/api/admin/projects/${projectId}/export`, { cookie: devCookie });
    const bundle = structuredClone(exported.data);
    bundle.questions[0].answers[0].productSku = 'NO-SUCH';
    const loaded = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(bundle),
    });
    assert.equal(loaded.response.status, 201);
    const dialogue = await request(server.base, `/api/admin/projects/${loaded.data.project.id}/dialogue`, {
      cookie: devCookie,
    });
    assert.equal(dialogue.data.questions[0].answers[0].does, 'need');
    assert.equal(dialogue.data.questions[0].answers[0].productId, '');
  });

  it('keeps answer needs through export and import', async () => {
    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Needs export' },
    });
    assert.equal(created.response.status, 201);
    const projectId = created.data.project.id;
    const question = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions`, {
      method: 'POST',
      cookie: devCookie,
      body: { id: 'Q1', text: sameTexts('How wide?'), phase: 'needs' },
    });
    assert.equal(question.response.status, 201);
    const saved = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions/Q1`, {
      method: 'PUT',
      cookie: devCookie,
      body: {
        text: sameTexts('How wide?'),
        hint: sameTexts(''),
        why: sameTexts(''),
        phase: 'needs',
        importance: 'medium',
        answerForm: 'buttons',
        freeText: false,
        helpButton: false,
        answers: [{
          id: 'a1',
          label: sameTexts('Wide'),
          synonyms: sameTexts(''),
          does: 'need',
          next: 'END',
          needs: [
            { key: 'desk.width', op: '>=', value: 140, level: 'high' },
            { key: 'monitor.arm', op: '=', value: 2, level: 'medium' },
          ],
        }],
        rejectNext: 'END',
      },
    });
    assert.equal(saved.response.status, 200);

    const exported = await request(server.base, `/api/admin/projects/${projectId}/export`, { cookie: devCookie });
    assert.equal(exported.response.status, 200);
    assert.deepEqual(exported.data.questions[0].answers[0].needs, [
      { key: 'desk.width', op: '>=', value: 140, level: 'high' },
      { key: 'monitor.arm', op: '=', value: 2, level: 'medium' },
    ]);

    const loaded = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(exported.data),
    });
    assert.equal(loaded.response.status, 201);
    const copy = await request(server.base, `/api/admin/projects/${loaded.data.project.id}/dialogue`, {
      cookie: devCookie,
    });
    assert.deepEqual(copy.data.questions[0].answers[0].needs, exported.data.questions[0].answers[0].needs);
  });

  it('round-trips version 3 texts and imports version 2 strings as Russian', async () => {
    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Language export' },
    });
    const projectId = created.data.project.id;
    const type = await request(server.base, `/api/admin/projects/${projectId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-L',
        name: { ru: 'Стол', en: 'Desk', sr: 'Sto' },
        typeId: type.data.type.id,
        priceEur: 10,
      },
    });
    await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions`, {
      method: 'POST',
      cookie: devCookie,
      body: { id: 'Q1', text: { ru: 'Для кого?', en: 'Who is it for?', sr: 'Za koga je?' }, phase: 'situation' },
    });

    const exported = await request(server.base, `/api/admin/projects/${projectId}/export`, { cookie: devCookie });
    assert.equal(exported.data.version, 3);
    assert.deepEqual(exported.data.products[0].name, { ru: 'Стол', en: 'Desk', sr: 'Sto' });
    assert.deepEqual(exported.data.questions[0].text, { ru: 'Для кого?', en: 'Who is it for?', sr: 'Za koga je?' });

    const loaded = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(exported.data),
    });
    assert.equal(loaded.response.status, 201);
    const copyProducts = await request(server.base, `/api/admin/projects/${loaded.data.project.id}/products`, {
      cookie: devCookie,
    });
    const copyDialogue = await request(server.base, `/api/admin/projects/${loaded.data.project.id}/dialogue`, {
      cookie: devCookie,
    });
    assert.deepEqual(copyProducts.data.products[0].name, { ru: 'Стол', en: 'Desk', sr: 'Sto' });
    assert.equal(copyDialogue.data.questions[0].text.sr, 'Za koga je?');

    const v2 = {
      format: 'sos-project',
      version: 2,
      project: { name: 'Version two' },
      types: [{ id: 't1', name: 'Desk' }],
      models: [],
      products: [{
        sku: 'DESK-2',
        name: 'Straight',
        typeId: 't1',
        priceEur: 10,
        modelId: null,
        useZoneDepthMm: 0,
      }],
      questions: [{
        id: 'Q1',
        text: 'Which desk?',
        hint: '',
        why: '',
        phase: 'needs',
        importance: 'medium',
        answerForm: 'buttons',
        freeText: false,
        helpButton: false,
        answers: [{ id: 'a1', label: 'Skip', synonyms: '', does: 'need', productId: '', next: 'END' }],
        rejectNext: 'END',
      }],
      environment: null,
      counts: { types: 1, models: 0, products: 1, questions: 1 },
    };
    const importedV2 = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(v2),
    });
    assert.equal(importedV2.response.status, 201);
    const v2Products = await request(server.base, `/api/admin/projects/${importedV2.data.project.id}/products`, {
      cookie: devCookie,
    });
    const v2Dialogue = await request(server.base, `/api/admin/projects/${importedV2.data.project.id}/dialogue`, {
      cookie: devCookie,
    });
    assert.deepEqual(v2Products.data.products[0].name, { ru: 'Straight', en: '', sr: '' });
    assert.deepEqual(v2Dialogue.data.questions[0].text, { ru: 'Which desk?', en: '', sr: '' });
  });
});

describe('project export and import without storage', () => {
  let server;
  let devCookie;

  before(async () => {
    server = await startServer(createStorage({}));
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
  });

  after(async () => {
    if (server) await server.close();
  });

  it('exports and imports a project that has no models and no environment', async () => {
    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Bare office' },
    });
    assert.equal(created.response.status, 201);
    const projectId = created.data.project.id;

    const type = await request(server.base, `/api/admin/projects/${projectId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    assert.equal(type.response.status, 201);

    const exported = await request(server.base, `/api/admin/projects/${projectId}/export`, { cookie: devCookie });
    assert.equal(exported.response.status, 200);
    assert.equal(exported.data.models.length, 0);
    assert.equal(exported.data.environment, null);

    const loaded = await request(server.base, '/api/admin/projects/import', {
      method: 'POST',
      cookie: devCookie,
      raw: true,
      body: JSON.stringify(exported.data),
    });
    assert.equal(loaded.response.status, 201);
    const types = await request(server.base, `/api/admin/projects/${loaded.data.project.id}/types`, {
      cookie: devCookie,
    });
    assert.equal(types.data.types[0].name, 'Desk');
  });
});


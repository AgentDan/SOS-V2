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
import { createModelsStore } from '../models/store.js';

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

async function startServer(storage = createMemoryStorage()) {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-products-'));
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

async function login(base, loginName, password) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password },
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

function uploadProductFile(base, projectId, productId, cookie, buffer, filename = 'file.glb') {
  const query = new URLSearchParams({ filename });
  return request(base, `${productsPath(projectId, productId)}/model?${query}`, {
    method: 'PUT',
    cookie,
    raw: true,
    body: buffer,
  });
}

function productsPath(projectId, productId) {
  const root = `/api/admin/projects/${projectId}/products`;
  return productId ? `${root}/${productId}` : root;
}

function productBody(overrides = {}) {
  return {
    sku: 'DESK-1',
    name: 'Desk',
    type: 'Desk',
    priceEur: 189.5,
    ...overrides,
  };
}

describe('products', () => {
  let server;
  let devCookie;
  let clientCookie;
  const unit = cube([0, 0, 0], [1, 1, 1]);
  const wide = cube([0, 0, 0], [2, 1, 1]);

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'client-products', password: 'password1', type: 'client' },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await login(server.base, 'client-products', 'password1');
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

  it('creates a product, keeps the sku unique per project, and returns the model size', async () => {
    const projectId = await makeProject('Product studio');
    const otherId = await makeProject('Other product studio');
    const missing = await request(server.base, productsPath(randomUUID()), { cookie: devCookie });
    assert.equal(missing.response.status, 404);
    assert.equal(missing.data.error, 'Project not found');

    const uploaded = await upload(server.base, projectId, devCookie, unit, 'Desk shell');
    assert.equal(uploaded.response.status, 201);
    const modelId = uploaded.data.model.id;

    const created = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ modelId, useZoneDepthMm: 700 }),
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.data.product.sku, 'DESK-1');
    assert.equal(created.data.product.priceEur, 189.5);
    assert.equal(created.data.product.modelId, modelId);
    assert.equal(created.data.product.useZoneDepthMm, 700);
    assert.equal(created.data.product.createdBy, DEV_LOGIN);
    assert.equal(Object.hasOwn(created.data.product, 'priceCents'), false);
    assert.equal(Object.hasOwn(created.data.product, 'skuKey'), false);
    assert.equal(created.data.product.model.id, modelId);
    assert.equal(created.data.product.model.name, 'Desk shell');
    assert.deepEqual(created.data.product.model.sizeMm, { x: 1000, y: 1000, z: 1000 });
    assert.equal(created.data.product.model.bytes, unit.length);
    assert.equal(created.data.product.model.uploadedBy, DEV_LOGIN);
    assert.equal(typeof created.data.product.model.createdAt, 'string');
    assert.equal(Object.hasOwn(created.data.product.model, 'fileHash'), false);

    const second = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ sku: 'lamp.2', name: 'Lamp', priceEur: 189 }),
    });
    assert.equal(second.response.status, 201);
    assert.equal(second.data.product.priceEur, 189);
    assert.equal(second.data.product.model, null);

    const duplicate = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ sku: 'desk-1', name: 'Again' }),
    });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.data.field, 'sku');

    const elsewhere = await request(server.base, productsPath(otherId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody(),
    });
    assert.equal(elsewhere.response.status, 201);

    const listed = await request(server.base, productsPath(projectId), { cookie: devCookie });
    assert.equal(listed.response.status, 200);
    assert.deepEqual(listed.data.products.map((product) => product.sku), ['DESK-1', 'lamp.2']);
    assert.deepEqual(listed.data.products[0].model.sizeMm, { x: 1000, y: 1000, z: 1000 });

    const renamed = await request(server.base, productsPath(projectId, created.data.product.id), {
      method: 'PATCH',
      cookie: devCookie,
      body: { sku: 'DESK-2', priceEur: 200 },
    });
    assert.equal(renamed.response.status, 200);
    assert.equal(renamed.data.product.sku, 'DESK-2');
    assert.equal(renamed.data.product.priceEur, 200);
    assert.equal(renamed.data.product.modelId, modelId);

    const missingProduct = await request(server.base, productsPath(projectId, randomUUID()), {
      method: 'PATCH',
      cookie: devCookie,
      body: { name: 'Nope' },
    });
    assert.equal(missingProduct.response.status, 404);
    assert.equal(missingProduct.data.error, 'Product not found');
  });

  it('rejects an empty name, a three-decimal price, and a negative price', async () => {
    const projectId = await makeProject('Checked products');
    const emptyName = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ name: '  ' }),
    });
    assert.equal(emptyName.response.status, 400);
    assert.equal(emptyName.data.field, 'name');

    const decimals = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ priceEur: 1.234 }),
    });
    assert.equal(decimals.response.status, 400);
    assert.equal(decimals.data.field, 'priceEur');

    const negative = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ priceEur: -1 }),
    });
    assert.equal(negative.response.status, 400);
    assert.equal(negative.data.field, 'priceEur');
  });

  it('rejects a model from another project', async () => {
    const projectId = await makeProject('Model home');
    const otherId = await makeProject('Model away');
    const uploaded = await upload(server.base, otherId, devCookie, unit, 'Foreign chair');
    assert.equal(uploaded.response.status, 201);
    const created = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ modelId: uploaded.data.model.id }),
    });
    assert.equal(created.response.status, 422);
    assert.equal(created.data.field, 'modelId');
    assert.equal(created.data.error, 'Model not found in this project');
  });

  it('refuses a client on every product route', async () => {
    const projectId = await makeProject('Closed products');
    const paths = [
      ['GET', productsPath(projectId)],
      ['POST', productsPath(projectId)],
      ['PATCH', productsPath(projectId, randomUUID())],
      ['DELETE', productsPath(projectId, randomUUID())],
      ['PUT', `${productsPath(projectId, randomUUID())}/model?filename=nope.glb`],
      ['DELETE', `${productsPath(projectId, randomUUID())}/model`],
    ];
    for (const [method, pathname] of paths) {
      const denied = await request(server.base, pathname, {
        method,
        cookie: clientCookie,
        body: method === 'GET' || method === 'DELETE' ? undefined : method === 'PUT' ? unit : productBody(),
        raw: method === 'PUT',
      });
      assert.equal(denied.response.status, 403, `${method} ${pathname}`);
    }
  });

  it('refuses to delete a model that products use, and allows it after the products are gone', async () => {
    const projectId = await makeProject('Linked models');
    const uploaded = await upload(server.base, projectId, devCookie, unit, 'Shared shell');
    assert.equal(uploaded.response.status, 201);
    const modelId = uploaded.data.model.id;
    const skus = ['A', 'B', 'C', 'D', 'E', 'F'];
    const ids = [];
    for (const sku of skus) {
      const created = await request(server.base, productsPath(projectId), {
        method: 'POST',
        cookie: devCookie,
        body: productBody({ sku, name: sku, priceEur: 10, modelId }),
      });
      assert.equal(created.response.status, 201);
      ids.push(created.data.product.id);
    }

    const replaced = await request(
      server.base,
      `/api/admin/projects/${projectId}/models/${modelId}/file?filename=wide.glb`,
      { method: 'PUT', cookie: devCookie, raw: true, body: wide },
    );
    assert.equal(replaced.response.status, 200);

    const blocked = await request(server.base, `/api/admin/projects/${projectId}/models/${modelId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(blocked.response.status, 409);
    assert.equal(blocked.data.error, 'This model is used by 6 product(s): A, B, C, D, E and 1 more');

    for (const id of ids) {
      const removed = await request(server.base, productsPath(projectId, id), {
        method: 'DELETE',
        cookie: devCookie,
      });
      assert.equal(removed.response.status, 204);
    }

    const removedModel = await request(server.base, `/api/admin/projects/${projectId}/models/${modelId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removedModel.response.status, 204);
  });

  it('removes products when the project is deleted', async () => {
    const projectId = await makeProject('Disposable studio');
    const created = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ sku: 'TEMP' }),
    });
    assert.equal(created.response.status, 201);
    const removed = await request(server.base, `/api/admin/projects/${projectId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);

    const direct = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await direct.connect();
    const left = await direct.db(server.dbName).collection('products').countDocuments({ projectId });
    await direct.close();
    assert.equal(left, 0);
  });

  it('adds product and model counts to the project list', async () => {
    const projectId = await makeProject('Counted studio');
    const uploaded = await upload(server.base, projectId, devCookie, unit, 'Counted shell');
    assert.equal(uploaded.response.status, 201);
    for (const sku of ['ONE', 'TWO']) {
      const created = await request(server.base, productsPath(projectId), {
        method: 'POST',
        cookie: devCookie,
        body: productBody({ sku, modelId: uploaded.data.model.id, priceEur: 10 }),
      });
      assert.equal(created.response.status, 201);
    }
    const listed = await request(server.base, '/api/admin/projects', { cookie: devCookie });
    const project = listed.data.projects.find((item) => item.id === projectId);
    assert.deepEqual(project.counts, { products: 2, models: 1, types: 0 });
  });

  it('uploads a model onto a product, replaces a private file, and keeps a shared model unchanged', async () => {
    const projectId = await makeProject('Model on the product');
    const missingProject = await uploadProductFile(server.base, randomUUID(), randomUUID(), devCookie, unit);
    assert.equal(missingProject.response.status, 404);
    assert.equal(missingProject.data.error, 'Project not found');

    const shelf = await upload(server.base, projectId, devCookie, unit, 'Shelf');
    assert.equal(shelf.response.status, 201);

    const created = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ sku: 'CHAIR', name: 'Chair', priceEur: 20 }),
    });
    assert.equal(created.response.status, 201);
    const productId = created.data.product.id;

    const untouched = await request(server.base, `${productsPath(projectId, productId)}/model`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(untouched.response.status, 204);
    const stillThere = await request(server.base, `/api/admin/projects/${projectId}/models`, { cookie: devCookie });
    assert.deepEqual(stillThere.data.models.map((model) => model.name), ['Shelf']);

    const missingProduct = await uploadProductFile(server.base, projectId, randomUUID(), devCookie, unit);
    assert.equal(missingProduct.response.status, 404);
    assert.equal(missingProduct.data.error, 'Product not found');

    const first = await uploadProductFile(server.base, projectId, productId, devCookie, unit, 'chair.glb');
    assert.equal(first.response.status, 200);
    assert.equal(first.data.product.model.name, 'CHAIR');
    assert.equal(first.data.product.modelId, first.data.product.model.id);
    assert.deepEqual(first.data.product.model.sizeMm, { x: 1000, y: 1000, z: 1000 });
    assert.equal(first.data.product.model.uploadedBy, DEV_LOGIN);
    const modelId = first.data.product.modelId;

    const replaced = await uploadProductFile(server.base, projectId, productId, devCookie, wide, 'wide.glb');
    assert.equal(replaced.response.status, 200);
    assert.equal(replaced.data.product.modelId, modelId);
    assert.equal(replaced.data.product.model.name, 'CHAIR');
    assert.deepEqual(replaced.data.product.model.sizeMm, { x: 2000, y: 1000, z: 1000 });

    const stool = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ sku: 'STOOL', name: 'Stool', priceEur: 15, modelId }),
    });
    assert.equal(stool.response.status, 201);

    const flat = cube([0, 0, 0], [1, 1, 0.5]);
    const copied = await uploadProductFile(server.base, projectId, productId, devCookie, flat, 'flat.glb');
    assert.equal(copied.response.status, 200);
    assert.notEqual(copied.data.product.modelId, modelId);
    assert.equal(copied.data.product.model.name, 'CHAIR 2');
    assert.deepEqual(copied.data.product.model.sizeMm, { x: 1000, y: 1000, z: 500 });

    const products = await request(server.base, productsPath(projectId), { cookie: devCookie });
    const stoolCard = products.data.products.find((product) => product.sku === 'STOOL');
    assert.equal(stoolCard.modelId, modelId);
    assert.deepEqual(stoolCard.model.sizeMm, { x: 2000, y: 1000, z: 1000 });

    const detached = await request(server.base, `${productsPath(projectId, productId)}/model`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(detached.response.status, 204);
    const chair = await request(server.base, productsPath(projectId), { cookie: devCookie });
    const chairCard = chair.data.products.find((product) => product.sku === 'CHAIR');
    assert.equal(chairCard.modelId, null);
    assert.equal(chairCard.model, null);
    const afterCopy = await request(server.base, `/api/admin/projects/${projectId}/models`, { cookie: devCookie });
    assert.deepEqual(afterCopy.data.models.map((model) => model.id).sort(), [modelId, shelf.data.model.id].sort());

    const detachedStool = await request(server.base, `${productsPath(projectId, stool.data.product.id)}/model`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(detachedStool.response.status, 204);
    const again = await request(server.base, `${productsPath(projectId, stool.data.product.id)}/model`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(again.response.status, 204);
    const left = await request(server.base, `/api/admin/projects/${projectId}/models`, { cookie: devCookie });
    assert.deepEqual(left.data.models.map((model) => model.name), ['Shelf']);

    const broken = await uploadProductFile(server.base, projectId, productId, devCookie, Buffer.from('hello'), 'broken.glb');
    assert.equal(broken.response.status, 422);
    assert.equal(broken.data.error, 'Not a GLB file');

    const huge = await uploadProductFile(
      server.base,
      projectId,
      productId,
      devCookie,
      Buffer.alloc(25 * 1024 * 1024 + 1),
      'huge.glb',
    );
    assert.equal(huge.response.status, 413);
    assert.equal(huge.data.error, 'Model is too large (max 25 MB)');
  });

  it('adds a numeric suffix until the model name is free', async () => {
    const projectId = await makeProject('Taken model names');
    const lamp = await upload(server.base, projectId, devCookie, unit, 'LAMP');
    const lamp2 = await upload(server.base, projectId, devCookie, wide, 'LAMP 2');
    assert.equal(lamp.response.status, 201);
    assert.equal(lamp2.response.status, 201);
    const created = await request(server.base, productsPath(projectId), {
      method: 'POST',
      cookie: devCookie,
      body: productBody({ sku: 'LAMP', name: 'Lamp', priceEur: 12 }),
    });
    assert.equal(created.response.status, 201);
    const uploaded = await uploadProductFile(server.base, projectId, created.data.product.id, devCookie, unit, 'lamp.glb');
    assert.equal(uploaded.response.status, 200);
    assert.equal(uploaded.data.product.model.name, 'LAMP 3');
    assert.notEqual(uploaded.data.product.modelId, lamp.data.model.id);
    assert.notEqual(uploaded.data.product.modelId, lamp2.data.model.id);

    const models = await request(server.base, `/api/admin/projects/${projectId}/models`, { cookie: devCookie });
    const kept = models.data.models.find((model) => model.id === lamp.data.model.id);
    const keptWide = models.data.models.find((model) => model.id === lamp2.data.model.id);
    assert.deepEqual(kept.sizeMm, { x: 1000, y: 1000, z: 1000 });
    assert.deepEqual(keptWide.sizeMm, { x: 2000, y: 1000, z: 1000 });
  });
});

describe('products without storage', () => {
  it('creates and updates products from model cards when storage is not configured', async () => {
    const server = await startServer(createStorage({}));
    try {
      const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
      assert.equal(dev.response.status, 200);
      const project = await request(server.base, '/api/admin/projects', {
        method: 'POST',
        cookie: dev.cookie,
        body: { name: 'Offline products' },
      });
      assert.equal(project.response.status, 201);
      const projectId = project.data.project.id;

      const direct = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
      await direct.connect();
      const store = createModelsStore(direct.db(server.dbName).collection('models'));
      const card = await store.create({
        projectId,
        name: 'Offline chair',
        fileHash: 'offline-hash',
        bytes: 12,
        sizeMm: { x: 800, y: 700, z: 600 },
        originalFileName: 'chair.glb',
        uploadedBy: DEV_LOGIN,
      });
      await direct.close();

      const models = await request(server.base, `/api/admin/projects/${projectId}/models`, { cookie: dev.cookie });
      assert.equal(models.response.status, 503);

      const blockedUpload = await request(
        server.base,
        `${productsPath(projectId, 'pending')}/model?filename=chair.glb`,
        { method: 'PUT', cookie: dev.cookie, raw: true, body: cube([0, 0, 0], [1, 1, 1]) },
      );
      assert.equal(blockedUpload.response.status, 404);

      const created = await request(server.base, productsPath(projectId), {
        method: 'POST',
        cookie: dev.cookie,
        body: productBody({ sku: 'CHAIR', modelId: card.id, priceEur: 42 }),
      });
      assert.equal(created.response.status, 201);
      assert.deepEqual(created.data.product.model.sizeMm, { x: 800, y: 700, z: 600 });

      const blocked = await request(
        server.base,
        `${productsPath(projectId, created.data.product.id)}/model?filename=chair.glb`,
        { method: 'PUT', cookie: dev.cookie, raw: true, body: cube([0, 0, 0], [1, 1, 1]) },
      );
      assert.equal(blocked.response.status, 503);
      assert.equal(blocked.data.error, 'Storage is not configured');

      const blockedDelete = await request(server.base, `${productsPath(projectId, created.data.product.id)}/model`, {
        method: 'DELETE',
        cookie: dev.cookie,
      });
      assert.equal(blockedDelete.response.status, 503);
      const stillLinked = await request(server.base, productsPath(projectId), { cookie: dev.cookie });
      assert.equal(stillLinked.data.products[0].modelId, card.id);

      const updated = await request(server.base, productsPath(projectId, created.data.product.id), {
        method: 'PATCH',
        cookie: dev.cookie,
        body: { priceEur: 43, modelId: null },
      });
      assert.equal(updated.response.status, 200);
      assert.equal(updated.data.product.priceEur, 43);
      assert.equal(updated.data.product.modelId, null);
      assert.equal(updated.data.product.model, null);

      const listed = await request(server.base, '/api/admin/projects', { cookie: dev.cookie });
      const found = listed.data.projects.find((item) => item.id === projectId);
      assert.deepEqual(found.counts, { products: 1, models: 1, types: 0 });
    } finally {
      await server.close();
    }
  });
});

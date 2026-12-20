import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createOpenAiClient } from '../../ai/openai.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const FIXTURE_KEY = 'fixture-key-for-translate-test';

function completion(items) {
  return JSON.stringify({
    choices: [{ message: { content: JSON.stringify({ items }) } }],
  });
}

async function startServer({ key = FIXTURE_KEY, fetchImpl } = {}) {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-translate-'));
  const dbName = `sos_test_${randomBytes(4).toString('hex')}`;
  const openai = createOpenAiClient({
    getKey: () => key,
    timeoutMs: 200,
    fetchImpl: fetchImpl || (async () => ({
      ok: true,
      status: 200,
      text: async () => completion([{ key: 'name', en: 'Desk', sr: 'Sto' }]),
    })),
  });
  const app = await createApp({
    sessionDir,
    mongoUri: TEST_MONGO_URI,
    mongoDbName: dbName,
    devLogin: DEV_LOGIN,
    devPassword: DEV_PASSWORD,
    clearDevPassword: false,
    serveStatic: false,
    log: () => {},
    openai,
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
  const data = await response.json();
  return { response, data, cookie: cookieFrom(response) };
}

async function login(base, loginName, password, app) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password, app },
  });
}

describe('admin translate', () => {
  let server;
  let emptyKeyServer;
  let devCookie;
  let clientCookie;

  before(async () => {
    server = await startServer();
    emptyKeyServer = await startServer({ key: '' });
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
    const emptyDev = await login(emptyKeyServer.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(emptyDev.response.status, 200);
    emptyKeyServer.devCookie = emptyDev.cookie;

    const project = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Translate studio' },
    });
    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'translate-client', password: 'password1', type: 'client', projectId: project.data.project.id },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await login(server.base, 'translate-client', 'password1', 'client');
    clientCookie = signedIn.cookie;
  });

  after(async () => {
    if (server) await server.close();
    if (emptyKeyServer) await emptyKeyServer.close();
  });

  async function setModel(base, cookie) {
    const saved = await request(base, '/api/admin/ai', {
      method: 'PATCH',
      cookie,
      body: { model: 'pack.v1' },
    });
    assert.equal(saved.response.status, 200);
  }

  it('returns a translation when the model and key are set', async () => {
    await setModel(server.base, devCookie);
    const result = await request(server.base, '/api/admin/translate', {
      method: 'POST',
      cookie: devCookie,
      body: { items: [{ key: 'name', text: 'Стол', kind: 'name' }] },
    });
    assert.equal(result.response.status, 200);
    assert.deepEqual(result.data.items, [{ key: 'name', en: 'Desk', sr: 'Sto' }]);
  });

  it('rejects a missing key, a missing model, a bad body, a rate limit and a client', async () => {
    const noModel = await request(emptyKeyServer.base, '/api/admin/translate', {
      method: 'POST',
      cookie: emptyKeyServer.devCookie,
      body: { items: [{ key: 'name', text: 'Стол', kind: 'name' }] },
    });
    assert.equal(noModel.response.status, 400);
    assert.equal(noModel.data.error, 'Set an AI model first (AI tab)');

    await setModel(emptyKeyServer.base, emptyKeyServer.devCookie);
    const noKey = await request(emptyKeyServer.base, '/api/admin/translate', {
      method: 'POST',
      cookie: emptyKeyServer.devCookie,
      body: { items: [{ key: 'name', text: 'Стол', kind: 'name' }] },
    });
    assert.equal(noKey.response.status, 400);
    assert.equal(noKey.data.error, 'The API key is not set on the server');

    const bad = await request(server.base, '/api/admin/translate', {
      method: 'POST',
      cookie: devCookie,
      body: { items: [] },
    });
    assert.equal(bad.response.status, 400);

    const forbidden = await request(server.base, '/api/admin/translate', {
      method: 'POST',
      cookie: clientCookie,
      body: { items: [{ key: 'name', text: 'Стол', kind: 'name' }] },
    });
    assert.equal(forbidden.response.status, 403);

    await setModel(server.base, devCookie);
    let last;
    for (let index = 0; index < 21; index += 1) {
      last = await request(server.base, '/api/admin/translate', {
        method: 'POST',
        cookie: devCookie,
        body: { items: [{ key: 'name', text: 'Стол', kind: 'name' }] },
      });
    }
    assert.equal(last.response.status, 429);
    assert.equal(last.data.error, 'Too many tries, wait a minute');
  });

  it('clips a long translation on a word boundary', async () => {
    const clipServer = await startServer({
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        text: async () => completion([{
          key: 'label',
          en: 'This caption is far too long for a short answer button on the client screen',
          sr: 'Kratko',
        }]),
      }),
    });
    try {
      const dev = await login(clipServer.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
      await setModel(clipServer.base, clipServer.devCookie || dev.cookie);
      const result = await request(clipServer.base, '/api/admin/translate', {
        method: 'POST',
        cookie: dev.cookie,
        body: { items: [{ key: 'label', text: 'Я', kind: 'label' }] },
      });
      assert.equal(result.response.status, 200);
      assert.equal(result.data.items[0].en.length <= 60, true);
      assert.equal(result.data.items[0].en.includes('screen'), false);
      assert.equal(result.data.items[0].en.endsWith(' '), false);
    } finally {
      await clipServer.close();
    }
  });
});

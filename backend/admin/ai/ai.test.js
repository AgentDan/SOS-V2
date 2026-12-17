import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createOpenAiClient } from '../../ai/openai.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const FIXTURE_KEY = 'fixture-key-for-ai-admin-test';
const BODY_MARKER = 'admin-check-body-marker-do-not-leak';

const CHECK_MESSAGES = {
  ok: 'OpenAI answered and the model was found',
  no_key: 'The API key is not set on the server',
  unauthorized: 'OpenAI rejected the API key',
  model_not_found: 'This model was not found for your account',
  rate_limited: 'OpenAI is limiting requests, try again later',
  timeout: 'OpenAI did not answer in time',
  unreachable: 'Could not reach OpenAI',
  provider_error: 'OpenAI returned an error',
};

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function closeServer(server) {
  if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

function startProbe() {
  const seen = { hits: 0 };
  let status = 200;
  let delayMs = 0;
  const server = http.createServer((req, res) => {
    seen.hits += 1;
    const send = () => {
      if (res.writableEnded) return;
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: BODY_MARKER } }));
    };
    if (delayMs > 0) setTimeout(send, delayMs);
    else send();
  });
  return listen(server).then((port) => ({
    baseUrl: `http://127.0.0.1:${port}`,
    seen,
    setStatus(next) {
      status = next;
      delayMs = 0;
    },
    setDelay(next) {
      delayMs = next;
      status = 200;
    },
    close: () => closeServer(server),
  }));
}

async function closedBaseUrl() {
  const server = http.createServer();
  const port = await listen(server);
  await closeServer(server);
  return `http://127.0.0.1:${port}`;
}

async function startServer() {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-ai-'));
  const dbName = `sos_test_${randomBytes(4).toString('hex')}`;
  const openai = createOpenAiClient({ timeoutMs: 80 });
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
    dbName,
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

function assertNoKey(text) {
  assert.equal(String(text).includes(FIXTURE_KEY), false);
  assert.equal(String(text).includes(BODY_MARKER), false);
  assert.equal(String(text).includes('Bearer'), false);
  assert.equal(String(text).includes('Authorization'), false);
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
  assertNoKey(text);
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  return { response, data, cookie: cookieFrom(response), text };
}

async function login(base, loginName, password) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password },
  });
}

async function captureLogs(fn) {
  const lines = [];
  const original = {
    error: console.error,
    log: console.log,
    warn: console.warn,
  };
  const push = (args) => {
    lines.push(args.map((item) => {
      if (typeof item === 'string') return item;
      if (item instanceof Error) return `${item.name} ${item.message}`;
      try {
        return JSON.stringify(item);
      } catch {
        return '';
      }
    }).join(' '));
  };
  console.error = (...args) => push(args);
  console.log = (...args) => push(args);
  console.warn = (...args) => push(args);
  try {
    await fn();
  } finally {
    console.error = original.error;
    console.log = original.log;
    console.warn = original.warn;
  }
  for (const line of lines) assertNoKey(line);
}

async function clearSettings(dbName) {
  const viewer = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await viewer.connect();
  try {
    await viewer.db(dbName).collection('settings').deleteMany({ _id: 'ai' });
  } finally {
    await viewer.close();
  }
}

describe('admin ai', { concurrency: false }, () => {
  let server;
  let probe;
  let devCookie;
  let adminCookie;
  let clientCookie;
  let savedKey;
  let savedBase;

  before(async () => {
    savedKey = process.env.OPENAI_API_KEY;
    savedBase = process.env.OPENAI_BASE_URL;
    delete process.env.OPENAI_API_KEY;
    probe = await startProbe();
    process.env.OPENAI_BASE_URL = probe.baseUrl;
    server = await startServer();

    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD);
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;

    const adminCreated = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'plain-admin', password: 'admin-secret-1', type: 'admin' },
    });
    assert.equal(adminCreated.response.status, 201);
    const clientCreated = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'plain-client', password: 'client-secret-1', type: 'client' },
    });
    assert.equal(clientCreated.response.status, 201);

    const adminAuth = await login(server.base, 'plain-admin', 'admin-secret-1');
    assert.equal(adminAuth.response.status, 200);
    adminCookie = adminAuth.cookie;
    const clientAuth = await login(server.base, 'plain-client', 'client-secret-1');
    assert.equal(clientAuth.response.status, 200);
    clientCookie = clientAuth.cookie;
  });

  after(async () => {
    if (server) await server.close();
    if (probe) await probe.close();
    if (savedKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = savedKey;
    if (savedBase === undefined) delete process.env.OPENAI_BASE_URL;
    else process.env.OPENAI_BASE_URL = savedBase;
  });

  it('returns an empty model when no settings document exists', async () => {
    await clearSettings(server.dbName);
    const result = await request(server.base, '/api/admin/ai', { cookie: devCookie });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.ai.provider, 'openai');
    assert.equal(result.data.ai.model, '');
    assert.equal(result.data.ai.enabled, false);
    assert.equal(result.data.ai.keyConfigured, false);
    assert.equal(result.data.ai.updatedBy, null);
    assert.equal(result.data.ai.updatedAt, null);
    assert.equal(Object.hasOwn(result.data.ai, 'key'), false);
  });

  it('reports keyConfigured from the server environment and never returns the key', async () => {
    delete process.env.OPENAI_API_KEY;
    const missing = await request(server.base, '/api/admin/ai', { cookie: devCookie });
    assert.equal(missing.data.ai.keyConfigured, false);

    process.env.OPENAI_API_KEY = FIXTURE_KEY;
    const present = await request(server.base, '/api/admin/ai', { cookie: devCookie });
    assert.equal(present.data.ai.keyConfigured, true);
    assert.equal(present.text.includes(FIXTURE_KEY), false);

    delete process.env.OPENAI_API_KEY;
    const cleared = await request(server.base, '/api/admin/ai', { cookie: devCookie });
    assert.equal(cleared.data.ai.keyConfigured, false);
  });

  it('rejects a bad model name and refuses to enable AI before a model is saved', async () => {
    await clearSettings(server.dbName);
    const bad = await request(server.base, '/api/admin/ai', {
      method: 'PATCH',
      cookie: devCookie,
      body: { model: 'bad name' },
    });
    assert.equal(bad.response.status, 400);
    assert.equal(bad.data.field, 'model');

    const empty = await request(server.base, '/api/admin/ai', {
      method: 'PATCH',
      cookie: devCookie,
      body: { model: '' },
    });
    assert.equal(empty.response.status, 400);
    assert.equal(empty.data.field, 'model');

    const enabled = await request(server.base, '/api/admin/ai', {
      method: 'PATCH',
      cookie: devCookie,
      body: { enabled: true },
    });
    assert.equal(enabled.response.status, 400);
    assert.equal(enabled.data.field, 'model');
    assert.equal(enabled.data.error, 'Set a model name first');

    const still = await request(server.base, '/api/admin/ai', { cookie: devCookie });
    assert.equal(still.data.ai.model, '');
    assert.equal(still.data.ai.enabled, false);
  });

  it('saves a model and lets Dev and Admin read it back', async () => {
    const saved = await request(server.base, '/api/admin/ai', {
      method: 'PATCH',
      cookie: devCookie,
      body: { model: 'pack.v1' },
    });
    assert.equal(saved.response.status, 200);
    assert.equal(saved.data.ai.model, 'pack.v1');
    assert.equal(saved.data.ai.enabled, false);
    assert.equal(saved.data.ai.updatedBy, DEV_LOGIN);
    assert.equal(typeof saved.data.ai.updatedAt, 'string');

    const read = await request(server.base, '/api/admin/ai', { cookie: devCookie });
    assert.equal(read.data.ai.model, 'pack.v1');
    assert.equal(read.data.ai.enabled, false);

    const byAdmin = await request(server.base, '/api/admin/ai', {
      method: 'PATCH',
      cookie: adminCookie,
      body: { enabled: true },
    });
    assert.equal(byAdmin.response.status, 200);
    assert.equal(byAdmin.data.ai.enabled, true);
    assert.equal(byAdmin.data.ai.model, 'pack.v1');
    assert.equal(byAdmin.data.ai.updatedBy, 'plain-admin');

    const off = await request(server.base, '/api/admin/ai', {
      method: 'PATCH',
      cookie: devCookie,
      body: { enabled: false },
    });
    assert.equal(off.response.status, 200);
    assert.equal(off.data.ai.enabled, false);
  });

  it('checks the saved model and returns a fixed message for every reason', async () => {
    const saved = await request(server.base, '/api/admin/ai', {
      method: 'PATCH',
      cookie: devCookie,
      body: { model: 'pack.v1', enabled: false },
    });
    assert.equal(saved.response.status, 200);
    assert.equal(saved.data.ai.model, 'pack.v1');
    process.env.OPENAI_BASE_URL = probe.baseUrl;
    process.env.OPENAI_API_KEY = FIXTURE_KEY;
    probe.setStatus(200);

    const cases = [
      ['unauthorized', () => probe.setStatus(401)],
      ['model_not_found', () => probe.setStatus(404)],
      ['rate_limited', () => probe.setStatus(429)],
      ['provider_error', () => probe.setStatus(500)],
      ['timeout', () => probe.setDelay(1000)],
    ];

    await captureLogs(async () => {
      const connected = await request(server.base, '/api/admin/ai/check', {
        method: 'POST',
        cookie: devCookie,
      });
      assert.equal(connected.response.status, 200);
      assert.equal(connected.data.ok, true);
      assert.equal(connected.data.message, CHECK_MESSAGES.ok);
      assert.equal(typeof connected.data.ms, 'number');

      for (const [reason, prepare] of cases) {
        prepare();
        const result = await request(server.base, '/api/admin/ai/check', {
          method: 'POST',
          cookie: devCookie,
        });
        assert.equal(result.response.status, 200, reason);
        assert.equal(result.data.ok, false, reason);
        assert.equal(result.data.message, CHECK_MESSAGES[reason], reason);
        assert.equal(typeof result.data.ms, 'number');
        assert.equal(Object.hasOwn(result.data, 'reason'), false);
      }

      delete process.env.OPENAI_API_KEY;
      const hits = probe.seen.hits;
      const noKey = await request(server.base, '/api/admin/ai/check', {
        method: 'POST',
        cookie: devCookie,
      });
      assert.equal(noKey.response.status, 200);
      assert.equal(noKey.data.ok, false);
      assert.equal(noKey.data.message, CHECK_MESSAGES.no_key);
      assert.equal(probe.seen.hits, hits);

      process.env.OPENAI_API_KEY = FIXTURE_KEY;
      process.env.OPENAI_BASE_URL = await closedBaseUrl();
      const offline = await request(server.base, '/api/admin/ai/check', {
        method: 'POST',
        cookie: devCookie,
      });
      assert.equal(offline.response.status, 200);
      assert.equal(offline.data.ok, false);
      assert.equal(offline.data.message, CHECK_MESSAGES.unreachable);
    });

    process.env.OPENAI_BASE_URL = probe.baseUrl;

    const viewer = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await viewer.connect();
    try {
      const doc = await viewer.db(server.dbName).collection('settings').findOne({ _id: 'ai' });
      assert.deepEqual(Object.keys(doc).sort(), ['_id', 'enabled', 'model', 'updatedAt', 'updatedBy']);
      assert.equal(JSON.stringify(doc).includes(FIXTURE_KEY), false);
    } finally {
      await viewer.close();
    }
  });

  it('returns 400 from check when the model name is missing', async () => {
    await clearSettings(server.dbName);

    const result = await request(server.base, '/api/admin/ai/check', {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(result.response.status, 400);
    assert.equal(result.data.error, 'Set a model name first');
    assert.equal(result.data.field, undefined);
  });

  it('gives a client 403 and a visitor 401 on every AI route', async () => {
    const routes = [
      { method: 'GET', path: '/api/admin/ai' },
      { method: 'PATCH', path: '/api/admin/ai', body: { model: 'pack.v1' } },
      { method: 'POST', path: '/api/admin/ai/check' },
    ];
    for (const route of routes) {
      const anonymous = await request(server.base, route.path, { method: route.method, body: route.body });
      assert.equal(anonymous.response.status, 401, `${route.method} ${route.path}`);
      const asClient = await request(server.base, route.path, {
        method: route.method,
        body: route.body,
        cookie: clientCookie,
      });
      assert.equal(asClient.response.status, 403, `${route.method} ${route.path}`);
    }
  });
});

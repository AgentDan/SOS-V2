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

async function makeTempDir() {
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-publish-'));
}

async function startServer() {
  const sessionDir = await makeTempDir();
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
    app,
    sessionDir,
    dbName,
    mongoUri: TEST_MONGO_URI,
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
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { response, data, cookie: cookieFrom(response) };
}

describe('admin publish status', () => {
  let server;

  before(async () => {
    server = await startServer();
  });

  after(async () => {
    if (server) await server.close();
  });

  it('requires login', async () => {
    const result = await request(server.base, '/api/admin/publish/status');
    assert.equal(result.response.status, 401);
  });

  it('returns an empty pending list for Dev', async () => {
    const auth = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: DEV_LOGIN, password: DEV_PASSWORD, app: 'admin' },
    });
    assert.equal(auth.response.status, 200);

    const status = await request(server.base, '/api/admin/publish/status', { cookie: auth.cookie });
    assert.equal(status.response.status, 200);
    assert.deepEqual(status.data, { pending: [] });
  });

  it('returns an empty pending list for Admin', async () => {
    const dev = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: DEV_LOGIN, password: DEV_PASSWORD, app: 'admin' },
    });
    const created = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: dev.cookie,
      body: { login: 'plain-admin', password: 'password1', role: 'admin' },
    });
    assert.equal(created.response.status, 201);

    const adminAuth = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: 'plain-admin', password: 'password1', app: 'admin' },
    });
    const status = await request(server.base, '/api/admin/publish/status', { cookie: adminAuth.cookie });
    assert.equal(status.response.status, 200);
    assert.deepEqual(status.data, { pending: [] });
  });

  it('rejects Client the same way as other admin routes', async () => {
    const dev = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: DEV_LOGIN, password: DEV_PASSWORD, app: 'admin' },
    });
    const created = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: dev.cookie,
      body: { login: 'plain-client', password: 'password1', role: 'client' },
    });
    assert.equal(created.response.status, 201);

    const clientAuth = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: 'plain-client', password: 'password1', app: 'client' },
    });
    const status = await request(server.base, '/api/admin/publish/status', { cookie: clientAuth.cookie });
    assert.equal(status.response.status, 403);
  });
});

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createTurnsStore } from '../../pipeline/turns-store.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

async function startServer() {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-turns-'));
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

async function login(base, loginName, password, app) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password, app },
  });
}

function turnsPath(projectId, query = '') {
  return `/api/admin/projects/${projectId}/turns${query}`;
}

describe('admin turns', () => {
  let server;
  let devCookie;
  let adminCookie;
  let clientCookie;
  let store;
  let mongo;

  before(async () => {
    server = await startServer();
    mongo = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await mongo.connect();
    store = createTurnsStore(mongo.db(server.dbName).collection('turn_traces'));
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
    const admin = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'admin-turns', password: 'password1', type: 'admin' },
    });
    assert.equal(admin.response.status, 201);
    const adminSignedIn = await login(server.base, 'admin-turns', 'password1', 'admin');
    assert.equal(adminSignedIn.response.status, 200);
    adminCookie = adminSignedIn.cookie;
    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'client-turns', password: 'password1', type: 'client' },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await login(server.base, 'client-turns', 'password1', 'client');
    assert.equal(signedIn.response.status, 200);
    clientCookie = signedIn.cookie;
  });

  after(async () => {
    if (mongo) await mongo.close();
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

  async function addTurn(projectId, { at, userId = 'client-1', turn = 1, packetType = 'open' }) {
    return store.add({
      projectId,
      userId,
      turn,
      lang: 'ru',
      packetType,
      at,
      ms: 12,
      failed: false,
      steps: [
        {
          id: 'CL-1',
          block: 'Entry',
          file: 'backend/blocks/cl-1-entry/index.js',
          ms: 1,
          input: { type: packetType },
          output: { type: packetType },
        },
      ],
    });
  }

  it('lists only this project, newest first, without steps, and pages with limit and before', async () => {
    const projectId = await makeProject('Turns studio');
    const otherId = await makeProject('Other turns studio');
    await addTurn(projectId, { at: '2026-12-20T10:00:00.000Z', packetType: 'open' });
    await addTurn(projectId, { at: '2026-12-20T11:00:00.000Z', packetType: 'answer' });
    await addTurn(projectId, { at: '2026-12-20T12:00:00.000Z', packetType: 'text' });
    const foreign = await addTurn(otherId, { at: '2026-12-20T13:00:00.000Z', packetType: 'open' });

    const listed = await request(server.base, turnsPath(projectId), { cookie: devCookie });
    assert.equal(listed.response.status, 200);
    const adminListed = await request(server.base, turnsPath(projectId), { cookie: adminCookie });
    assert.equal(adminListed.response.status, 403);
    assert.deepEqual(listed.data.turns.map((item) => item.packetType), ['text', 'answer', 'open']);
    assert.equal(listed.data.hasMore, false);
    assert.equal(Object.hasOwn(listed.data.turns[0], 'steps'), false);
    assert.equal(listed.data.turns[0].stepCount, 1);
    assert.equal(listed.data.turns[2].summary.questionId, null);
    assert.equal(listed.data.turns[2].summary.understood, null);

    const page = await request(server.base, turnsPath(projectId, '?limit=2'), { cookie: devCookie });
    assert.equal(page.response.status, 200);
    assert.deepEqual(page.data.turns.map((item) => item.packetType), ['text', 'answer']);
    assert.equal(page.data.hasMore, true);

    const next = await request(
      server.base,
      turnsPath(projectId, `?limit=2&before=${encodeURIComponent(page.data.turns[1].at)}`),
      { cookie: devCookie },
    );
    assert.equal(next.response.status, 200);
    assert.deepEqual(next.data.turns.map((item) => item.packetType), ['open']);
    assert.equal(next.data.hasMore, false);

    const badLimit = await request(server.base, turnsPath(projectId, '?limit=0'), { cookie: devCookie });
    assert.equal(badLimit.response.status, 400);
    const badBefore = await request(server.base, turnsPath(projectId, '?before=yesterday'), { cookie: devCookie });
    assert.equal(badBefore.response.status, 400);

    const stolen = await request(server.base, `${turnsPath(projectId)}/${foreign.id}`, { cookie: devCookie });
    assert.equal(stolen.response.status, 404);
    assert.equal(stolen.data.error, 'Turn not found');
  });

  it('adds a short summary from the stored steps and leaves a record without steps unchanged', async () => {
    const projectId = await makeProject('Turn summary');
    await store.add({
      projectId,
      userId: 'client-1',
      turn: 2,
      lang: 'ru',
      packetType: 'answer',
      at: '2026-12-20T11:00:00.000Z',
      ms: 12,
      failed: false,
      steps: [
        {
          id: 'CL-1',
          block: 'Entry',
          file: 'backend/blocks/cl-1-entry/index.js',
          ms: 1,
          input: { type: 'answer', payload: { questionId: 'Q-01', value: 'self' } },
          output: { type: 'answer', payload: { questionId: 'Q-01', value: 'self' } },
        },
        {
          id: 'DM-1',
          block: 'Receive · Understand',
          file: 'backend/blocks/dm-1-receive/index.js',
          ms: 1,
          input: { type: 'answer', payload: { questionId: 'Q-01', value: 'self' } },
          output: { type: 'answer', payload: { questionId: 'Q-01', value: 'self' }, answerId: 'self' },
        },
      ],
    });
    await store.add({
      projectId,
      userId: 'client-1',
      turn: 3,
      lang: 'ru',
      packetType: 'text',
      at: '2026-12-20T12:00:00.000Z',
      ms: 8,
      failed: false,
      steps: [
        {
          id: 'CL-1',
          block: 'Entry',
          file: 'backend/blocks/cl-1-entry/index.js',
          ms: 1,
          input: { type: 'text', payload: { text: 'абракадабра' } },
          output: { type: 'text', payload: { text: 'абракадабра' } },
        },
        {
          id: 'AI-1',
          block: 'AI layer 1 (code)',
          file: 'backend/blocks/ai-1-dictionary/index.js',
          ms: 1,
          input: { type: 'text', payload: { text: 'абракадабра' } },
          output: { type: 'text', payload: { text: 'абракадабра' }, matches: [] },
        },
      ],
    });
    await mongo.db(server.dbName).collection('turn_traces').insertOne({
      id: 'old-turn',
      projectId,
      userId: 'client-1',
      turn: 1,
      lang: 'ru',
      packetType: 'open',
      at: '2026-12-20T10:00:00.000Z',
      ms: 4,
      failed: false,
      stepCount: 0,
    });

    const listed = await request(server.base, turnsPath(projectId), { cookie: devCookie });
    assert.equal(listed.response.status, 200);
    assert.equal(Object.hasOwn(listed.data.turns[0], 'steps'), false);
    assert.deepEqual(listed.data.turns[0].summary, {
      questionId: null,
      answerId: null,
      text: 'абракадабра',
      understood: false,
    });
    assert.deepEqual(listed.data.turns[1].summary, {
      questionId: 'Q-01',
      answerId: 'self',
      text: null,
      understood: true,
    });
    assert.equal(Object.hasOwn(listed.data.turns[2], 'summary'), false);
    assert.equal(Object.hasOwn(listed.data.turns[2], 'steps'), false);

    await store.add({
      projectId,
      userId: 'client-1',
      turn: 4,
      lang: 'ru',
      packetType: 'text',
      questionId: 'Q-02',
      at: '2026-12-20T13:00:00.000Z',
      ms: 8,
      failed: false,
      steps: [
        {
          id: 'CL-1',
          block: 'Entry',
          file: 'backend/blocks/cl-1-entry/index.js',
          ms: 1,
          input: { type: 'text', payload: { text: 'непонятно' } },
          output: { type: 'text', payload: { text: 'непонятно' } },
        },
      ],
    });
    const withQuestion = await request(server.base, turnsPath(projectId), { cookie: devCookie });
    assert.equal(withQuestion.response.status, 200);
    assert.equal(withQuestion.data.turns[0].summary.questionId, 'Q-02');
    assert.equal(withQuestion.data.turns[0].summary.understood, false);
    const stored = await request(
      server.base,
      `${turnsPath(projectId)}/${withQuestion.data.turns[0].id}`,
      { cookie: devCookie },
    );
    assert.equal(stored.response.status, 200);
    assert.equal(stored.data.questionId, 'Q-02');
  });

  it('returns the full turn, 404 for a missing turn, 403 for admin and client, and 401 for a visitor', async () => {
    const missingProject = await request(server.base, turnsPath(randomUUID()), { cookie: devCookie });
    assert.equal(missingProject.response.status, 404);
    assert.equal(missingProject.data.error, 'Project not found');

    const projectId = await makeProject('Turn detail');
    const saved = await addTurn(projectId, { at: '2026-12-20T10:00:00.000Z' });

    const detail = await request(server.base, `${turnsPath(projectId)}/${saved.id}`, { cookie: devCookie });
    assert.equal(detail.response.status, 200);
    assert.equal(detail.data.id, saved.id);
    assert.equal(Array.isArray(detail.data.steps), true);
    assert.equal(detail.data.steps[0].id, 'CL-1');

    const missing = await request(server.base, `${turnsPath(projectId)}/${randomUUID()}`, { cookie: devCookie });
    assert.equal(missing.response.status, 404);
    assert.equal(missing.data.error, 'Turn not found');

    const denied = await request(server.base, turnsPath(projectId), { cookie: clientCookie });
    assert.equal(denied.response.status, 403);

    const adminDenied = await request(server.base, turnsPath(projectId), { cookie: adminCookie });
    assert.equal(adminDenied.response.status, 403);
    const adminDetailDenied = await request(server.base, `${turnsPath(projectId)}/${saved.id}`, { cookie: adminCookie });
    assert.equal(adminDetailDenied.response.status, 403);

    const visitor = await request(server.base, turnsPath(projectId));
    assert.equal(visitor.response.status, 401);
  });

  it('removes turn traces with the project', async () => {
    const projectId = await makeProject('Removed turns');
    await addTurn(projectId, { at: '2026-12-20T10:00:00.000Z' });
    const removed = await request(server.base, `/api/admin/projects/${projectId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);
    const left = await mongo.db(server.dbName).collection('turn_traces').countDocuments({ projectId });
    assert.equal(left, 0);
  });
});

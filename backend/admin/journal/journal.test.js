import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createJournalStore } from './store.js';
import { createJournalService } from './service.js';
import { parseJournalBefore, parseJournalLimit } from './routes.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

function memoryJournal() {
  const rows = [];
  return {
    rows,
    async add(entry) {
      rows.push({ ...entry });
      return { ...entry };
    },
    async list() {
      return { entries: [], hasMore: false };
    },
    async removeProject() {},
  };
}

describe('journal record and query parsing', () => {
  it('rejects empty, long, or non-string fields and trims spaces', async () => {
    const store = memoryJournal();
    const journal = createJournalService({ journal: store });

    await assert.rejects(
      () => journal.record({ projectId: 'p1', kind: '  ', summary: 'Hello' }),
      (err) => err.code === 'FIELD' && err.field === 'kind',
    );
    await assert.rejects(
      () => journal.record({ projectId: 'p1', kind: 'note', summary: '' }),
      (err) => err.code === 'FIELD' && err.field === 'summary',
    );
    await assert.rejects(
      () => journal.record({ projectId: 'p1', kind: 'x'.repeat(41), summary: 'Hello' }),
      (err) => err.code === 'FIELD' && err.field === 'kind',
    );
    await assert.rejects(
      () => journal.record({ projectId: 'p1', kind: 'note', summary: 'x'.repeat(501) }),
      (err) => err.code === 'FIELD' && err.field === 'summary',
    );
    await assert.rejects(
      () => journal.record({ projectId: 'p1', kind: 12, summary: 'Hello' }),
      (err) => err.code === 'FIELD' && err.field === 'kind',
    );
    await assert.rejects(
      () => journal.record({ projectId: 'p1', kind: 'note', summary: ['no'] }),
      (err) => err.code === 'FIELD' && err.field === 'summary',
    );

    const saved = await journal.record({
      projectId: 'p1',
      kind: '  note  ',
      summary: '  Client asked for a desk  ',
    });
    assert.equal(saved.kind, 'note');
    assert.equal(saved.summary, 'Client asked for a desk');
    assert.equal(store.rows[0].kind, 'note');
    assert.equal(store.rows[0].summary, 'Client asked for a desk');
  });

  it('parses limit and before', () => {
    assert.equal(parseJournalLimit(undefined), 50);
    assert.equal(parseJournalLimit(''), 50);
    assert.equal(parseJournalLimit('20'), 20);
    assert.equal(parseJournalLimit('200'), 200);
    assert.throws(() => parseJournalLimit('0'), (err) => err.code === 'FIELD' && err.field === 'limit');
    assert.throws(() => parseJournalLimit('201'), (err) => err.code === 'FIELD' && err.field === 'limit');
    assert.throws(() => parseJournalLimit('1.5'), (err) => err.code === 'FIELD' && err.field === 'limit');
    assert.throws(() => parseJournalLimit('abc'), (err) => err.code === 'FIELD' && err.field === 'limit');

    assert.equal(parseJournalBefore(undefined), null);
    assert.equal(parseJournalBefore(''), null);
    assert.equal(parseJournalBefore('2026-12-20T12:00:00.000Z'), '2026-12-20T12:00:00.000Z');
    assert.throws(() => parseJournalBefore('yesterday'), (err) => err.code === 'FIELD' && err.field === 'before');
    assert.throws(() => parseJournalBefore('2026-12-20'), (err) => err.code === 'FIELD' && err.field === 'before');
  });
});

async function startServer() {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-journal-'));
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

function journalPath(projectId, query = '') {
  return `/api/admin/projects/${projectId}/journal${query}`;
}

describe('journal', () => {
  let server;
  let devCookie;
  let clientCookie;
  let store;
  let mongo;

  before(async () => {
    server = await startServer();
    mongo = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await mongo.connect();
    store = createJournalStore(mongo.db(server.dbName).collection('journal'));
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'client-journal', password: 'password1', type: 'client' },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await login(server.base, 'client-journal', 'password1', 'client');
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

  async function addEntry(projectId, { at, kind, summary }) {
    return store.add({
      id: randomUUID(),
      projectId,
      at,
      kind,
      summary,
    });
  }

  it('lists only this project, newest first, and pages with limit and before', async () => {
    const projectId = await makeProject('Journal studio');
    const otherId = await makeProject('Other journal studio');
    await addEntry(projectId, { at: '2026-12-20T10:00:00.000Z', kind: 'note', summary: 'First' });
    await addEntry(projectId, { at: '2026-12-20T11:00:00.000Z', kind: 'note', summary: 'Second' });
    await addEntry(projectId, { at: '2026-12-20T12:00:00.000Z', kind: 'note', summary: 'Third' });
    await addEntry(otherId, { at: '2026-12-20T13:00:00.000Z', kind: 'note', summary: 'Elsewhere' });

    const listed = await request(server.base, journalPath(projectId), { cookie: devCookie });
    assert.equal(listed.response.status, 200);
    assert.deepEqual(listed.data.entries.map((entry) => entry.summary), ['Third', 'Second', 'First']);
    assert.equal(listed.data.hasMore, false);
    assert.equal(Object.hasOwn(listed.data.entries[0], 'projectId'), false);

    const page = await request(server.base, journalPath(projectId, '?limit=2'), { cookie: devCookie });
    assert.equal(page.response.status, 200);
    assert.deepEqual(page.data.entries.map((entry) => entry.summary), ['Third', 'Second']);
    assert.equal(page.data.hasMore, true);

    const next = await request(
      server.base,
      journalPath(projectId, `?limit=2&before=${encodeURIComponent(page.data.entries[1].at)}`),
      { cookie: devCookie },
    );
    assert.equal(next.response.status, 200);
    assert.deepEqual(next.data.entries.map((entry) => entry.summary), ['First']);
    assert.equal(next.data.hasMore, false);

    const badLimit = await request(server.base, journalPath(projectId, '?limit=0'), { cookie: devCookie });
    assert.equal(badLimit.response.status, 400);
    const badBefore = await request(server.base, journalPath(projectId, '?before=yesterday'), { cookie: devCookie });
    assert.equal(badBefore.response.status, 400);
  });

  it('returns 404 for a missing project, 403 for a client, and 401 for a visitor', async () => {
    const missing = await request(server.base, journalPath(randomUUID()), { cookie: devCookie });
    assert.equal(missing.response.status, 404);
    assert.equal(missing.data.error, 'Project not found');

    const projectId = await makeProject('Closed journal');
    const denied = await request(server.base, journalPath(projectId), { cookie: clientCookie });
    assert.equal(denied.response.status, 403);

    const visitor = await request(server.base, journalPath(projectId));
    assert.equal(visitor.response.status, 401);
  });

  it('removes journal entries with the project and has no write routes', async () => {
    const projectId = await makeProject('Removed journal');
    await addEntry(projectId, { at: '2026-12-20T10:00:00.000Z', kind: 'note', summary: 'Keep until delete' });

    for (const method of ['POST', 'PATCH', 'DELETE']) {
      const blocked = await request(server.base, journalPath(projectId), {
        method,
        cookie: devCookie,
        body: method === 'DELETE' ? undefined : { kind: 'note', summary: 'Nope' },
      });
      assert.equal(blocked.response.status, 404, method);
    }

    const removed = await request(server.base, `/api/admin/projects/${projectId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);
    const left = await mongo.db(server.dbName).collection('journal').countDocuments({ projectId });
    assert.equal(left, 0);
  });
});

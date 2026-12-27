import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createJournalStore } from './store.js';
import { parseJournalBefore, parseJournalLimit } from './routes.js';
import { ABANDONED_AFTER_MINUTES } from './store.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

describe('journal query parsing', () => {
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

async function startServer(now) {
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
    now,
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

function turn(overrides) {
  return {
    n: 1,
    at: '2026-12-20T10:00:00.000Z',
    lang: 'ru',
    questionId: 'Q-01',
    reply: 'Для кого?',
    question: 'Для кого?',
    input: null,
    text: null,
    understood: null,
    answerId: null,
    answerLabel: null,
    productId: null,
    answeredAt: null,
    ...overrides,
  };
}

describe('journal conversations', () => {
  let server;
  let clock;
  let devCookie;
  let clientCookie;
  let store;
  let mongo;

  before(async () => {
    clock = { ms: Date.parse('2026-12-26T12:00:00.000Z') };
    server = await startServer(() => clock.ms);
    mongo = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await mongo.connect();
    store = createJournalStore(mongo.db(server.dbName).collection('journal_conversations'));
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

  async function addConversation(projectId, fields) {
    return store.insert({
      id: fields.id || randomUUID(),
      projectId,
      userId: fields.userId || 'u1',
      login: fields.login || 'ann',
      startedAt: fields.startedAt,
      lastAt: fields.lastAt || fields.startedAt,
      endedAt: fields.endedAt ?? null,
      status: fields.status || 'finished',
      lang: fields.lang || 'ru',
      turns: fields.turns || [turn()],
    });
  }

  it('keeps one active conversation per client in a project', async () => {
    const projectId = await makeProject('Active journal');
    await addConversation(projectId, {
      userId: 'same',
      startedAt: '2026-12-20T10:00:00.000Z',
      status: 'active',
      endedAt: null,
    });
    await assert.rejects(
      () => addConversation(projectId, {
        userId: 'same',
        startedAt: '2026-12-20T11:00:00.000Z',
        status: 'active',
        endedAt: null,
      }),
      (err) => err?.code === 11000,
    );
  });

  it('shows an active conversation as abandoned after 30 minutes', async () => {
    const projectId = await makeProject('Abandoned journal');
    const startedAt = new Date(clock.ms - (ABANDONED_AFTER_MINUTES * 60 * 1000 + 1000)).toISOString();
    const saved = await addConversation(projectId, {
      startedAt,
      lastAt: startedAt,
      status: 'active',
      endedAt: null,
    });

    const listed = await request(server.base, journalPath(projectId), { cookie: devCookie });
    assert.equal(listed.response.status, 200);
    assert.equal(listed.data.conversations[0].id, saved.id);
    assert.equal(listed.data.conversations[0].status, 'abandoned');

    const summary = await request(server.base, journalPath(projectId, '/summary'), { cookie: devCookie });
    assert.equal(summary.response.status, 200);
    assert.equal(summary.data.abandoned, 1);
    assert.equal(summary.data.active, 0);
  });

  it('lists only this project, newest first, and pages with limit and before', async () => {
    const projectId = await makeProject('Journal studio');
    const otherId = await makeProject('Other journal studio');
    await addConversation(projectId, { startedAt: '2026-12-20T10:00:00.000Z', login: 'first' });
    await addConversation(projectId, { startedAt: '2026-12-20T11:00:00.000Z', login: 'second' });
    await addConversation(projectId, { startedAt: '2026-12-20T12:00:00.000Z', login: 'third' });
    await addConversation(otherId, { startedAt: '2026-12-20T13:00:00.000Z', login: 'elsewhere' });

    const listed = await request(server.base, journalPath(projectId), { cookie: devCookie });
    assert.equal(listed.response.status, 200);
    assert.deepEqual(listed.data.conversations.map((entry) => entry.login), ['third', 'second', 'first']);
    assert.equal(listed.data.hasMore, false);
    assert.equal(Object.hasOwn(listed.data.conversations[0], 'projectId'), false);

    const page = await request(server.base, journalPath(projectId, '?limit=2'), { cookie: devCookie });
    assert.equal(page.response.status, 200);
    assert.deepEqual(page.data.conversations.map((entry) => entry.login), ['third', 'second']);
    assert.equal(page.data.hasMore, true);

    const next = await request(
      server.base,
      journalPath(projectId, `?limit=2&before=${encodeURIComponent(page.data.conversations[1].startedAt)}`),
      { cookie: devCookie },
    );
    assert.equal(next.response.status, 200);
    assert.deepEqual(next.data.conversations.map((entry) => entry.login), ['first']);
    assert.equal(next.data.hasMore, false);

    const badLimit = await request(server.base, journalPath(projectId, '?limit=0'), { cookie: devCookie });
    assert.equal(badLimit.response.status, 400);
    const badBefore = await request(server.base, journalPath(projectId, '?before=yesterday'), { cookie: devCookie });
    assert.equal(badBefore.response.status, 400);
  });

  it('builds the summary from known conversations', async () => {
    const projectId = await makeProject('Summary journal');
    await addConversation(projectId, {
      startedAt: '2026-12-20T10:00:00.000Z',
      status: 'finished',
      endedAt: '2026-12-20T10:05:00.000Z',
      turns: [
        turn({
          input: 'button',
          understood: true,
          answerId: 'self',
          answerLabel: 'Для себя',
          answeredAt: '2026-12-20T10:01:00.000Z',
        }),
      ],
    });
    await addConversation(projectId, {
      startedAt: '2026-12-20T11:00:00.000Z',
      status: 'restarted',
      endedAt: '2026-12-20T11:05:00.000Z',
      turns: [
        turn({
          input: 'text',
          text: '  Hello  ',
          understood: false,
          answeredAt: '2026-12-20T11:01:00.000Z',
        }),
        turn({
          n: 2,
          input: 'text',
          text: 'hello',
          understood: false,
          answeredAt: '2026-12-20T11:02:00.000Z',
        }),
      ],
    });
    const stale = new Date(clock.ms - (ABANDONED_AFTER_MINUTES * 60 * 1000 + 5000)).toISOString();
    await addConversation(projectId, {
      startedAt: stale,
      lastAt: stale,
      status: 'active',
      endedAt: null,
      turns: [turn({ questionId: 'Q-02' })],
    });

    const summary = await request(server.base, journalPath(projectId, '/summary'), { cookie: devCookie });
    assert.equal(summary.response.status, 200);
    assert.equal(summary.data.total, 3);
    assert.equal(summary.data.finished, 1);
    assert.equal(summary.data.restarted, 1);
    assert.equal(summary.data.abandoned, 1);
    assert.equal(summary.data.active, 0);
    assert.deepEqual(summary.data.stoppedAt, [
      { questionId: 'Q-01', count: 1 },
      { questionId: 'Q-02', count: 1 },
    ]);
    assert.equal(summary.data.notUnderstood.length, 1);
    assert.equal(summary.data.notUnderstood[0].questionId, 'Q-01');
    assert.equal(summary.data.notUnderstood[0].count, 2);
    assert.equal(summary.data.answers[0].answerId, 'self');
    assert.equal(summary.data.answers[0].count, 1);
  });

  it('returns a conversation, 404 for another project, 403 for a client, and 401 for a visitor', async () => {
    const projectId = await makeProject('Open journal');
    const otherId = await makeProject('Other open journal');
    const saved = await addConversation(projectId, {
      startedAt: '2026-12-20T10:00:00.000Z',
      turns: [turn({ input: 'text', text: 'keep me', understood: false })],
    });

    const opened = await request(server.base, journalPath(projectId, `/${saved.id}`), { cookie: devCookie });
    assert.equal(opened.response.status, 200);
    assert.equal(opened.data.turns[0].text, 'keep me');

    const foreign = await request(server.base, journalPath(otherId, `/${saved.id}`), { cookie: devCookie });
    assert.equal(foreign.response.status, 404);
    assert.equal(foreign.data.error, 'Conversation not found');

    const missing = await request(server.base, journalPath(randomUUID()), { cookie: devCookie });
    assert.equal(missing.response.status, 404);
    assert.equal(missing.data.error, 'Project not found');

    const denied = await request(server.base, journalPath(projectId), { cookie: clientCookie });
    assert.equal(denied.response.status, 403);

    const visitor = await request(server.base, journalPath(projectId));
    assert.equal(visitor.response.status, 401);
  });

  it('removes conversations with the project and has no write routes', async () => {
    const projectId = await makeProject('Removed journal');
    await addConversation(projectId, { startedAt: '2026-12-20T10:00:00.000Z' });

    for (const method of ['POST', 'PATCH', 'DELETE']) {
      const blocked = await request(server.base, journalPath(projectId), {
        method,
        cookie: devCookie,
        body: method === 'DELETE' ? undefined : { login: 'nope' },
      });
      assert.equal(blocked.response.status, 404, method);
    }

    const removed = await request(server.base, `/api/admin/projects/${projectId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);
    const left = await mongo.db(server.dbName).collection('journal_conversations').countDocuments({ projectId });
    assert.equal(left, 0);
  });
});

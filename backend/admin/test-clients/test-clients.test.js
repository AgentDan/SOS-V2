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

async function startServer() {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-test-clients-'));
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

function sameTexts(value) {
  const text = typeof value === 'string' ? value : '';
  return { ru: text, en: text, sr: text };
}

function card(overrides = {}) {
  return {
    text: sameTexts(overrides.text || 'Для кого?'),
    hint: sameTexts(''),
    why: sameTexts(''),
    phase: 'needs',
    importance: 'medium',
    answerForm: overrides.answerForm || 'buttons',
    freeText: true,
    helpButton: false,
    answers: (overrides.answers || []).map((answer) => ({
      ...answer,
      label: sameTexts(answer.label),
      synonyms: sameTexts(answer.synonyms || ''),
    })),
    rejectNext: 'END',
  };
}

function stripClientId(value) {
  if (Array.isArray(value)) return value.map(stripClientId);
  if (!value || typeof value !== 'object') return value;
  const next = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === 'clientId') continue;
    next[key] = stripClientId(item);
  }
  return next;
}

function comparableTurn(record) {
  return {
    packetType: record.packetType,
    lang: record.lang,
    failed: record.failed === true,
    steps: (record.steps || []).map((step) => ({
      id: step.id,
      block: step.block,
      file: step.file,
      error: step.error || null,
      input: stripClientId(step.input),
      output: stripClientId(step.output),
    })),
  };
}

describe('admin test clients', () => {
  let server;
  let mongo;
  let devCookie;
  let adminCookie;
  let clientCookie;

  before(async () => {
    server = await startServer();
    mongo = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await mongo.connect();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;

    const admin = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'admin-test-clients', password: 'password1', type: 'admin' },
    });
    assert.equal(admin.response.status, 201);
    const adminAuth = await login(server.base, 'admin-test-clients', 'password1', 'admin');
    adminCookie = adminAuth.cookie;

    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'plain-test-clients', password: 'password1', type: 'client' },
    });
    assert.equal(client.response.status, 201);
    const clientAuth = await login(server.base, 'plain-test-clients', 'password1', 'client');
    clientCookie = clientAuth.cookie;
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

  async function addButtonsQuestion(projectId) {
    const created = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions`, {
      method: 'POST',
      cookie: devCookie,
      body: { id: 'Q-01', text: sameTexts('Для кого?'), phase: 'needs' },
    });
    assert.equal(created.response.status, 201);
    const saved = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions/Q-01`, {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Для кого?',
        answers: [
          { id: 'self', label: 'Для себя', synonyms: 'себе', does: 'need', next: 'END' },
        ],
      }),
    });
    assert.equal(saved.response.status, 200);
  }

  async function makeClient({ login, projectId, test = false, status }) {
    const created = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login, password: 'password1', type: 'client', projectId, test },
    });
    assert.equal(created.response.status, 201);
    if (status) {
      const patched = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
        method: 'PATCH',
        cookie: devCookie,
        body: { status },
      });
      assert.equal(patched.response.status, 200);
    }
    return created.data.user;
  }

  async function counts(projectId) {
    const turns = await mongo.db(server.dbName).collection('turn_traces').countDocuments({ projectId });
    const journal = await mongo.db(server.dbName).collection('journal_conversations').countDocuments({ projectId });
    return { turns, journal };
  }

  it('lets Dev list and walk a test client, and forbids Admin, Client and anonymous', async () => {
    const projectId = await makeProject('Test clients studio');
    await addButtonsQuestion(projectId);
    const tester = await makeClient({ login: 'tester-one', projectId, test: true });
    await makeClient({ login: 'real-one', projectId, test: false });

    const listed = await request(server.base, `/api/admin/projects/${projectId}/test-clients`, { cookie: devCookie });
    assert.equal(listed.response.status, 200);
    assert.deepEqual(listed.data.clients, [{ id: tester.id, login: 'tester-one' }]);

    const started = await request(
      server.base,
      `/api/admin/projects/${projectId}/test-clients/${tester.id}/start?lang=ru`,
      { cookie: devCookie },
    );
    assert.equal(started.response.status, 200);
    assert.equal(started.data.question.id, 'Q-01');

    const answered = await request(
      server.base,
      `/api/admin/projects/${projectId}/test-clients/${tester.id}/answer?lang=ru`,
      {
        method: 'POST',
        cookie: devCookie,
        body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' },
      },
    );
    assert.equal(answered.response.status, 200);
    assert.equal(answered.data.done, true);

    const reset = await request(
      server.base,
      `/api/admin/projects/${projectId}/test-clients/${tester.id}/reset?lang=ru`,
      { method: 'POST', cookie: devCookie },
    );
    assert.equal(reset.response.status, 200);
    assert.equal(reset.data.question.id, 'Q-01');

    const path = `/api/admin/projects/${projectId}/test-clients`;
    const anonymous = await request(server.base, path);
    assert.equal(anonymous.response.status, 401);
    const asAdmin = await request(server.base, path, { cookie: adminCookie });
    assert.equal(asAdmin.response.status, 403);
    const asClient = await request(server.base, path, { cookie: clientCookie });
    assert.equal(asClient.response.status, 403);

    const adminStart = await request(
      server.base,
      `${path}/${tester.id}/start?lang=ru`,
      { cookie: adminCookie },
    );
    assert.equal(adminStart.response.status, 403);
  });

  it('refuses a real client, another project and a disabled user without writing a turn or Journal', async () => {
    const projectId = await makeProject('Test clients deny');
    const otherId = await makeProject('Test clients other');
    await addButtonsQuestion(projectId);
    await addButtonsQuestion(otherId);
    const real = await makeClient({ login: 'real-deny', projectId, test: false });
    const foreign = await makeClient({ login: 'foreign-deny', projectId: otherId, test: true });
    const disabled = await makeClient({ login: 'disabled-deny', projectId, test: true, status: 'disabled' });

    const before = await counts(projectId);
    for (const user of [real, foreign, disabled]) {
      const started = await request(
        server.base,
        `/api/admin/projects/${projectId}/test-clients/${user.id}/start?lang=ru`,
        { cookie: devCookie },
      );
      assert.equal(started.response.status, 403, user.login);
      const answered = await request(
        server.base,
        `/api/admin/projects/${projectId}/test-clients/${user.id}/answer?lang=ru`,
        {
          method: 'POST',
          cookie: devCookie,
          body: { type: 'text', text: 'Для себя' },
        },
      );
      assert.equal(answered.response.status, 403, user.login);
    }
    const after = await counts(projectId);
    assert.deepEqual(after, before);
    const otherTurns = await mongo.db(server.dbName).collection('turn_traces').countDocuments({ projectId: otherId });
    assert.equal(otherTurns, 0);
  });

  it('records the same steps for an admin turn and the same client turn', async () => {
    const projectId = await makeProject('Test clients same steps');
    await addButtonsQuestion(projectId);
    const viaAdmin = await makeClient({ login: 'same-admin', projectId, test: true });
    const viaClient = await makeClient({ login: 'same-client', projectId, test: true });
    const clientAuth = await login(server.base, 'same-client', 'password1', 'client');
    assert.equal(clientAuth.response.status, 200);

    const adminStart = await request(
      server.base,
      `/api/admin/projects/${projectId}/test-clients/${viaAdmin.id}/start?lang=ru`,
      { cookie: devCookie },
    );
    const clientStart = await request(server.base, '/api/dialog/start?lang=ru', { cookie: clientAuth.cookie });
    assert.equal(adminStart.response.status, 200);
    assert.equal(clientStart.response.status, 200);
    assert.deepEqual(adminStart.data.question, clientStart.data.question);

    const body = { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' };
    const adminAnswer = await request(
      server.base,
      `/api/admin/projects/${projectId}/test-clients/${viaAdmin.id}/answer?lang=ru`,
      { method: 'POST', cookie: devCookie, body },
    );
    const clientAnswer = await request(server.base, '/api/dialog/answer?lang=ru', {
      method: 'POST',
      cookie: clientAuth.cookie,
      body,
    });
    assert.equal(adminAnswer.response.status, 200);
    assert.equal(clientAnswer.response.status, 200);
    assert.equal(adminAnswer.data.done, clientAnswer.data.done);

    const listed = await request(server.base, `/api/admin/projects/${projectId}/turns`, { cookie: devCookie });
    assert.equal(listed.response.status, 200);
    const adminTurns = [];
    const clientTurns = [];
    for (const item of listed.data.turns) {
      const record = await request(
        server.base,
        `/api/admin/projects/${projectId}/turns/${item.id}`,
        { cookie: devCookie },
      );
      if (item.userId === viaAdmin.id) adminTurns.push(comparableTurn(record.data));
      if (item.userId === viaClient.id) clientTurns.push(comparableTurn(record.data));
    }
    assert.equal(adminTurns.length, 2);
    assert.equal(clientTurns.length, 2);
    assert.deepEqual(adminTurns.reverse(), clientTurns.reverse());
  });
});

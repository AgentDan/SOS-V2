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
  return fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-users-'));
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
  return { response, data, cookie: cookieFrom(response), text };
}

async function login(base, loginName, password, app) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password, app },
  });
}

function assertNoPassword(payload, secret) {
  const text = JSON.stringify(payload ?? null);
  assert.equal(text.includes('passwordHash'), false);
  assert.equal(text.includes('password'), false);
  if (secret) assert.equal(text.includes(secret), false);
}

async function createUser(base, cookie, body) {
  return request(base, '/api/admin/users', { method: 'POST', cookie, body });
}

describe('admin users api', () => {
  let server;
  let devCookie;
  let adminCookie;
  let clientCookie;
  let adminUser;
  let clientUser;
  let devUser;

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;

    const adminCreated = await createUser(server.base, devCookie, {
      login: 'plain-admin',
      password: 'admin-secret-1',
      type: 'admin',
    });
    assert.equal(adminCreated.response.status, 201);
    adminUser = adminCreated.data.user;

    const clientCreated = await createUser(server.base, devCookie, {
      login: 'plain-client',
      password: 'client-secret-1',
      type: 'client',
    });
    assert.equal(clientCreated.response.status, 201);
    clientUser = clientCreated.data.user;

    const adminAuth = await login(server.base, 'plain-admin', 'admin-secret-1', 'admin');
    assert.equal(adminAuth.response.status, 200);
    adminCookie = adminAuth.cookie;

    const clientAuth = await login(server.base, 'plain-client', 'client-secret-1', 'client');
    assert.equal(clientAuth.response.status, 200);
    clientCookie = clientAuth.cookie;

    const list = await request(server.base, '/api/admin/users', { cookie: devCookie });
    devUser = list.data.users.find((user) => user.login === DEV_LOGIN);
  });

  after(async () => {
    if (server) await server.close();
  });

  it('returns the public user fields and never password data', async () => {
    const list = await request(server.base, '/api/admin/users', { cookie: devCookie });
    assert.equal(list.response.status, 200);
    assertNoPassword(list.data, 'admin-secret-1');
    assertNoPassword(list.data, 'client-secret-1');
    const sample = list.data.users.find((user) => user.login === 'plain-client');
    assert.equal(sample.type, 'client');
    assert.equal(sample.status, 'active');
    assert.equal(sample.active, true);
    assert.equal(sample.createdBy, DEV_LOGIN);
    assert.ok(sample.createdAt);
    assert.ok(sample.lastLoginAt);
    assert.equal(Object.hasOwn(sample, 'passwordHash'), false);
  });

  it('checks permissions for every users route', async () => {
    const targetId = clientUser.id;
    const routes = [
      { method: 'GET', path: '/api/admin/users' },
      { method: 'POST', path: '/api/admin/users', body: { login: 'perm-user', password: 'password1', type: 'client' } },
      { method: 'PATCH', path: `/api/admin/users/${targetId}`, body: { type: 'client' } },
      { method: 'POST', path: `/api/admin/users/${targetId}/password`, body: { password: 'password9' } },
      { method: 'DELETE', path: `/api/admin/users/${targetId}` },
    ];

    for (const route of routes) {
      const anonymous = await request(server.base, route.path, { method: route.method, body: route.body });
      assert.equal(anonymous.response.status, 401, `${route.method} ${route.path} without session`);

      const asClient = await request(server.base, route.path, {
        method: route.method,
        body: route.body,
        cookie: clientCookie,
      });
      assert.equal(asClient.response.status, 403, `${route.method} ${route.path} as Client`);
    }

    const adminList = await request(server.base, '/api/admin/users', { cookie: adminCookie });
    assert.equal(adminList.response.status, 200);
    assertNoPassword(adminList.data);

    const adminCreateDev = await createUser(server.base, adminCookie, {
      login: 'admin-made-dev',
      password: 'password1',
      type: 'dev',
    });
    assert.equal(adminCreateDev.response.status, 201);
    assert.equal(adminCreateDev.data.user.type, 'dev');

    const adminPatchDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'admin' },
    });
    assert.equal(adminPatchDev.response.status, 200);
    assert.equal(adminPatchDev.data.user.type, 'admin');

    const adminPromoteDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'dev' },
    });
    assert.equal(adminPromoteDev.response.status, 200);

    const adminPasswordDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}/password`, {
      method: 'POST',
      cookie: adminCookie,
      body: { password: 'password9' },
    });
    assert.equal(adminPasswordDev.response.status, 200);
    assertNoPassword(adminPasswordDev.data, 'password9');

    const adminDisableDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { active: false },
    });
    assert.equal(adminDisableDev.response.status, 200);

    const adminDeleteDev = await request(server.base, `/api/admin/users/${adminCreateDev.data.user.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(adminDeleteDev.response.status, 200);

    const adminCreateClient = await createUser(server.base, adminCookie, {
      login: 'from-admin',
      password: 'password1',
      type: 'client',
    });
    assert.equal(adminCreateClient.response.status, 201);
    assertNoPassword(adminCreateClient.data, 'password1');

    const adminPatchClient = await request(server.base, `/api/admin/users/${adminCreateClient.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { type: 'admin' },
    });
    assert.equal(adminPatchClient.response.status, 200);

    const adminPasswordClient = await request(
      server.base,
      `/api/admin/users/${adminCreateClient.data.user.id}/password`,
      { method: 'POST', cookie: adminCookie, body: { password: 'password8' } },
    );
    assert.equal(adminPasswordClient.response.status, 200);
    assertNoPassword(adminPasswordClient.data, 'password8');

    const adminDeleteClient = await request(server.base, `/api/admin/users/${adminCreateClient.data.user.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(adminDeleteClient.response.status, 200);
  });

  it('rejects a duplicate login and a short password', async () => {
    const created = await createUser(server.base, devCookie, {
      login: 'AliceUser',
      password: 'password1',
      type: 'client',
    });
    assert.equal(created.response.status, 201);
    assertNoPassword(created.data, 'password1');

    const duplicate = await createUser(server.base, devCookie, {
      login: 'aliceuser',
      password: 'password1',
      type: 'client',
    });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.data.error, 'This login is already taken');

    const shortPassword = await createUser(server.base, devCookie, {
      login: 'shorty',
      password: '1234567',
      type: 'client',
    });
    assert.equal(shortPassword.response.status, 400);
    assert.equal(shortPassword.data.field, 'password');
  });

  it('blocks self-delete and last active Dev changes', async () => {
    const selfDelete = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(selfDelete.response.status, 409);

    const selfDisable = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { active: false },
    });
    assert.equal(selfDisable.response.status, 409);

    const selfArchive = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { status: 'archived' },
    });
    assert.equal(selfArchive.response.status, 409);

    const demoteLast = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { type: 'admin' },
    });
    assert.equal(demoteLast.response.status, 409);
    assert.match(demoteLast.data.error, /last active Dev/);
  });

  it('ends sessions after disable, delete and password change', async () => {
    const created = await createUser(server.base, devCookie, {
      login: 'session-user',
      password: 'session-secret',
      type: 'client',
    });
    assert.equal(created.response.status, 201);
    const id = created.data.user.id;

    const first = await login(server.base, 'session-user', 'session-secret', 'client');
    assert.equal(first.response.status, 200);
    const disabled = await request(server.base, `/api/admin/users/${id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { active: false },
    });
    assert.equal(disabled.response.status, 200);
    const afterDisable = await request(server.base, '/api/auth/me', { cookie: first.cookie });
    assert.equal(afterDisable.response.status, 401);

    const denied = await login(server.base, 'session-user', 'session-secret', 'client');
    const wrong = await login(server.base, 'session-user', 'wrong-password', 'client');
    assert.equal(denied.response.status, 401);
    assert.deepEqual(denied.data, wrong.data);

    const enabled = await request(server.base, `/api/admin/users/${id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { active: true },
    });
    assert.equal(enabled.response.status, 200);

    const archived = await request(server.base, `/api/admin/users/${id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { status: 'archived' },
    });
    assert.equal(archived.response.status, 200);
    assert.equal(archived.data.user.status, 'archived');
    assert.equal(archived.data.user.active, false);
    const deniedArchive = await login(server.base, 'session-user', 'session-secret', 'client');
    assert.equal(deniedArchive.response.status, 401);

    const restoredFromArchive = await request(server.base, `/api/admin/users/${id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { status: 'active' },
    });
    assert.equal(restoredFromArchive.response.status, 200);
    assert.equal(restoredFromArchive.data.user.status, 'active');

    const second = await login(server.base, 'session-user', 'session-secret', 'client');
    assert.equal(second.response.status, 200);
    const changed = await request(server.base, `/api/admin/users/${id}/password`, {
      method: 'POST',
      cookie: devCookie,
      body: { password: 'session-secret-2' },
    });
    assert.equal(changed.response.status, 200);
    assertNoPassword(changed.data, 'session-secret-2');
    const afterPassword = await request(server.base, '/api/auth/me', { cookie: second.cookie });
    assert.equal(afterPassword.response.status, 401);

    const third = await login(server.base, 'session-user', 'session-secret-2', 'client');
    assert.equal(third.response.status, 200);
    const removed = await request(server.base, `/api/admin/users/${id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);
    const afterDelete = await request(server.base, '/api/auth/me', { cookie: third.cookie });
    assert.equal(afterDelete.response.status, 401);

    const gone = await login(server.base, 'session-user', 'session-secret-2', 'client');
    assert.equal(gone.response.status, 401);
  });

  it('lets a Dev manage another Dev when more than one active Dev exists', async () => {
    const created = await createUser(server.base, devCookie, {
      login: 'second-dev',
      password: 'second-secret',
      type: 'dev',
    });
    assert.equal(created.response.status, 201);
    const other = await login(server.base, 'second-dev', 'second-secret', 'admin');
    assert.equal(other.response.status, 200);

    const disabled = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: other.cookie,
      body: { active: false },
    });
    assert.equal(disabled.response.status, 200);

    const lastDisable = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'PATCH',
      cookie: other.cookie,
      body: { active: false },
    });
    assert.equal(lastDisable.response.status, 409);

    const lastArchive = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'archived' },
    });
    assert.equal(lastArchive.response.status, 409);
    assert.match(lastArchive.data.error, /last active Dev/);

    const restored = await request(server.base, `/api/admin/users/${devUser.id}`, {
      method: 'PATCH',
      cookie: other.cookie,
      body: { active: true },
    });
    assert.equal(restored.response.status, 200);

    const again = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(again.response.status, 200);
    devCookie = again.cookie;

    const deleted = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(deleted.response.status, 200);
  });

  it('stores the test flag, defaults to false, and resets it when the role leaves Client', async () => {
    const created = await createUser(server.base, devCookie, {
      login: 'plain-flag-client',
      password: 'password1',
      type: 'client',
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.data.user.test, false);

    const marked = await createUser(server.base, devCookie, {
      login: 'test-flag-client',
      password: 'password1',
      type: 'client',
      test: true,
    });
    assert.equal(marked.response.status, 201);
    assert.equal(marked.data.user.test, true);

    const listed = await request(server.base, '/api/admin/users', { cookie: devCookie });
    const fromList = listed.data.users.find((user) => user.id === marked.data.user.id);
    assert.equal(fromList.test, true);

    const cleared = await request(server.base, `/api/admin/users/${marked.data.user.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { test: false },
    });
    assert.equal(cleared.response.status, 200);
    assert.equal(cleared.data.user.test, false);

    const again = await request(server.base, `/api/admin/users/${marked.data.user.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { test: true },
    });
    assert.equal(again.response.status, 200);
    assert.equal(again.data.user.test, true);

    const demoted = await request(server.base, `/api/admin/users/${marked.data.user.id}`, {
      method: 'PATCH',
      cookie: devCookie,
      body: { type: 'admin' },
    });
    assert.equal(demoted.response.status, 200);
    assert.equal(demoted.data.user.test, false);
    assert.equal(demoted.data.user.type, 'admin');
  });

  it('treats an old user without the test field as false', async () => {
    const created = await createUser(server.base, devCookie, {
      login: 'legacy-client',
      password: 'password1',
      type: 'client',
    });
    assert.equal(created.response.status, 201);
    const mongo = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await mongo.connect();
    await mongo.db(server.dbName).collection('users').updateOne(
      { id: created.data.user.id },
      { $unset: { test: '' } },
    );
    await mongo.close();

    const listed = await request(server.base, '/api/admin/users', { cookie: devCookie });
    const legacy = listed.data.users.find((user) => user.id === created.data.user.id);
    assert.equal(legacy.test, false);
  });

  it('lets only Dev change the test flag', async () => {
    const created = await createUser(server.base, adminCookie, {
      login: 'admin-sees-test',
      password: 'password1',
      type: 'client',
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.data.user.test, false);

    const adminCreate = await createUser(server.base, adminCookie, {
      login: 'admin-sets-test',
      password: 'password1',
      type: 'client',
      test: true,
    });
    assert.equal(adminCreate.response.status, 403);

    const adminPatch = await request(server.base, `/api/admin/users/${created.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { test: true },
    });
    assert.equal(adminPatch.response.status, 403);

    const still = await request(server.base, '/api/admin/users', { cookie: adminCookie });
    const seen = still.data.users.find((user) => user.id === created.data.user.id);
    assert.equal(seen.test, false);
  });
});

describe('admin users client dialog', () => {
  let server;
  let devCookie;
  let clientCookie;

  before(async () => {
    server = await startServer();
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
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
    return created.data.project;
  }

  async function addQuestion(projectId, body) {
    const created = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        id: body.id,
        text: typeof body.text === 'string' ? { ru: body.text, en: body.text, sr: body.text } : body.text,
        phase: 'situation',
      },
    });
    assert.equal(created.response.status, 201);
    return created.data.question;
  }

  async function saveQuestion(projectId, body) {
    const saved = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions/${body.id}`, {
      method: 'PUT',
      cookie: devCookie,
      body: {
        text: typeof body.text === 'string' ? { ru: body.text, en: body.text, sr: body.text } : body.text,
        hint: { ru: '', en: '', sr: '' },
        why: { ru: '', en: '', sr: '' },
        phase: 'situation',
        importance: 'medium',
        answerForm: 'buttons',
        freeText: false,
        helpButton: false,
        answers: (body.answers || []).map((answer) => ({
          ...answer,
          label: typeof answer.label === 'string'
            ? { ru: answer.label, en: answer.label, sr: answer.label }
            : answer.label,
          synonyms: typeof answer.synonyms === 'string' || answer.synonyms == null
            ? { ru: answer.synonyms || '', en: answer.synonyms || '', sr: answer.synonyms || '' }
            : answer.synonyms,
        })),
        rejectNext: 'END',
      },
    });
    assert.equal(saved.response.status, 200);
    return saved.data.question;
  }

  async function makeClient(loginName, projectId) {
    const created = await createUser(server.base, devCookie, {
      login: loginName,
      password: 'client-secret-1',
      type: 'client',
      projectId: projectId || null,
    });
    assert.equal(created.response.status, 201);
    return created.data.user;
  }

  async function signInClient(loginName) {
    const auth = await login(server.base, loginName, 'client-secret-1', 'client');
    assert.equal(auth.response.status, 200);
    return auth.cookie;
  }

  async function answerAs(cookie, questionId, value) {
    const started = await request(server.base, '/api/dialog/start', { cookie });
    assert.equal(started.response.status, 200);
    const answered = await request(server.base, '/api/dialog/answer', {
      method: 'POST',
      cookie,
      body: { type: 'form', questionId, form: 'buttons', value },
    });
    assert.equal(answered.response.status, 200);
    return answered.data;
  }

  it('reads a client dialog and resets only that client', async () => {
    const staff = await createUser(server.base, devCookie, {
      login: 'dialog-admin',
      password: 'admin-secret-1',
      type: 'admin',
    });
    assert.equal(staff.response.status, 201);

    const noProject = await makeClient('dialog-noproj');
    const withProject = await makeProject('Dialog studio');
    const idle = await makeClient('dialog-idle', withProject.id);
    const first = await makeClient('dialog-one', withProject.id);
    const second = await makeClient('dialog-two', withProject.id);
    const finished = await makeClient('dialog-done', withProject.id);
    const missingQ = await makeClient('dialog-gone', withProject.id);

    await addQuestion(withProject.id, { id: 'Q-01', text: 'Who is it for?' });
    await addQuestion(withProject.id, { id: 'Q-02', text: 'Which table?' });
    await addQuestion(withProject.id, { id: 'Q-03', text: 'Which finish?' });
    await saveQuestion(withProject.id, {
      id: 'Q-01',
      text: 'Who is it for?',
      answers: [
        { id: 'self', label: 'For myself', synonyms: '', does: 'need', next: 'Q-02' },
        { id: 'family', label: 'For family', synonyms: '', does: 'need', next: 'Q-02' },
      ],
    });
    await saveQuestion(withProject.id, {
      id: 'Q-02',
      text: 'Which table?',
      answers: [
        { id: 'oak', label: 'Oak', synonyms: '', does: 'need', next: 'Q-03' },
        { id: 'white', label: 'White', synonyms: '', does: 'need', next: 'Q-03' },
      ],
    });
    await saveQuestion(withProject.id, {
      id: 'Q-03',
      text: 'Which finish?',
      answers: [
        { id: 'matte', label: 'Matte', synonyms: '', does: 'need', next: 'END' },
        { id: 'gloss', label: 'Gloss', synonyms: '', does: 'need', next: 'END' },
      ],
    });

    const asClient = await signInClient('dialog-idle');
    clientCookie = asClient;

    const deniedGet = await request(server.base, `/api/admin/users/${idle.id}/dialog`, { cookie: clientCookie });
    assert.equal(deniedGet.response.status, 403);
    const deniedReset = await request(server.base, `/api/admin/users/${idle.id}/dialog/reset`, {
      method: 'POST',
      cookie: clientCookie,
    });
    assert.equal(deniedReset.response.status, 403);

    const unknown = await request(server.base, '/api/admin/users/missing-user/dialog', { cookie: devCookie });
    assert.equal(unknown.response.status, 404);
    assert.equal(unknown.data.error, 'User not found');

    const staffDialog = await request(server.base, `/api/admin/users/${staff.data.user.id}/dialog`, { cookie: devCookie });
    assert.equal(staffDialog.response.status, 400);
    assert.equal(staffDialog.data.error, 'Only a Client has a dialog');

    const staffReset = await request(server.base, `/api/admin/users/${staff.data.user.id}/dialog/reset`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(staffReset.response.status, 400);
    assert.equal(staffReset.data.error, 'Only a Client has a dialog');

    const noProjectDialog = await request(server.base, `/api/admin/users/${noProject.id}/dialog`, { cookie: devCookie });
    assert.equal(noProjectDialog.response.status, 200);
    assert.deepEqual(noProjectDialog.data, {
      projectId: null,
      projectName: null,
      status: 'no-project',
      profile: null,
    });

    const noProjectReset = await request(server.base, `/api/admin/users/${noProject.id}/dialog/reset`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(noProjectReset.response.status, 409);
    assert.equal(noProjectReset.data.error, 'This client has no project');

    const idleDialog = await request(server.base, `/api/admin/users/${idle.id}/dialog`, { cookie: devCookie });
    assert.equal(idleDialog.response.status, 200);
    assert.equal(idleDialog.data.status, 'not-started');
    assert.deepEqual(idleDialog.data.steps, []);
    assert.equal(idleDialog.data.current, null);
    assert.equal(idleDialog.data.projectId, withProject.id);
    assert.equal(idleDialog.data.projectName, 'Dialog studio');
    assertNoPassword(idleDialog.data, 'client-secret-1');
    assert.equal(Object.hasOwn(idleDialog.data, 'passwordHash'), false);

    const idleReset = await request(server.base, `/api/admin/users/${idle.id}/dialog/reset`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(idleReset.response.status, 200);
    assert.deepEqual(idleReset.data, { ok: true });

    const firstCookie = await signInClient('dialog-one');
    await answerAs(firstCookie, 'Q-01', 'self');
    await answerAs(firstCookie, 'Q-02', 'oak');

    const secondCookie = await signInClient('dialog-two');
    await answerAs(secondCookie, 'Q-01', 'family');
    await answerAs(secondCookie, 'Q-02', 'white');

    const twoAnswers = await makeClient('dialog-twoans', withProject.id);
    const twoCookie = await signInClient('dialog-twoans');
    await answerAs(twoCookie, 'Q-01', 'family');
    const secondAnswer = await request(server.base, '/api/dialog/answer', {
      method: 'POST',
      cookie: twoCookie,
      body: { type: 'form', questionId: 'Q-02', form: 'buttons', value: 'oak' },
    });
    assert.equal(secondAnswer.response.status, 200);

    const twoDialog = await request(server.base, `/api/admin/users/${twoAnswers.id}/dialog`, { cookie: devCookie });
    assert.equal(twoDialog.response.status, 200);
    assert.equal(twoDialog.data.status, 'in-progress');
    assert.equal(twoDialog.data.steps.length, 2);
    assert.equal(twoDialog.data.answeredCount, 2);
    assert.equal(twoDialog.data.steps[0].questionId, 'Q-01');
    assert.equal(twoDialog.data.steps[0].questionText, 'Who is it for?');
    assert.equal(twoDialog.data.steps[0].answerId, 'family');
    assert.equal(twoDialog.data.steps[0].answerLabel, 'For family');
    assert.ok(twoDialog.data.steps[0].at);
    assert.equal(twoDialog.data.steps[1].questionId, 'Q-02');
    assert.equal(twoDialog.data.steps[1].questionText, 'Which table?');
    assert.equal(twoDialog.data.steps[1].answerLabel, 'Oak');
    assert.equal(twoDialog.data.current?.id, 'Q-03');
    assert.equal(twoDialog.data.current?.text, 'Which finish?');
    assert.ok(twoDialog.data.startedAt);
    assert.ok(twoDialog.data.updatedAt);
    assertNoPassword(twoDialog.data, 'client-secret-1');
    assert.equal(JSON.stringify(twoDialog.data).includes('passwordHash'), false);

    const finishedCookie = await signInClient('dialog-done');
    await answerAs(finishedCookie, 'Q-01', 'self');
    await answerAs(finishedCookie, 'Q-02', 'white');
    await answerAs(finishedCookie, 'Q-03', 'matte');
    const doneDialog = await request(server.base, `/api/admin/users/${finished.id}/dialog`, { cookie: devCookie });
    assert.equal(doneDialog.response.status, 200);
    assert.equal(doneDialog.data.status, 'done');
    assert.equal(doneDialog.data.current, null);
    assert.equal(doneDialog.data.steps.length, 3);

    const goneCookie = await signInClient('dialog-gone');
    await answerAs(goneCookie, 'Q-01', 'self');
    await answerAs(goneCookie, 'Q-02', 'oak');

    const removed = await request(server.base, `/api/admin/projects/${withProject.id}/dialogue/questions/Q-01`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);

    const goneDialog = await request(server.base, `/api/admin/users/${missingQ.id}/dialog`, { cookie: devCookie });
    assert.equal(goneDialog.response.status, 200);
    assert.equal(goneDialog.data.steps[0].questionId, 'Q-01');
    assert.equal(goneDialog.data.steps[0].questionText, null);
    assert.equal(goneDialog.data.steps[1].questionText, 'Which table?');

    const otherBefore = await request(server.base, `/api/admin/users/${second.id}/dialog`, { cookie: devCookie });
    assert.equal(otherBefore.data.steps.length, 2);

    const resetOne = await request(server.base, `/api/admin/users/${first.id}/dialog/reset`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(resetOne.response.status, 200);
    assert.deepEqual(resetOne.data, { ok: true });

    const firstAfter = await request(server.base, `/api/admin/users/${first.id}/dialog`, { cookie: devCookie });
    assert.equal(firstAfter.data.status, 'not-started');
    assert.deepEqual(firstAfter.data.steps, []);

    const secondAfter = await request(server.base, `/api/admin/users/${second.id}/dialog`, { cookie: devCookie });
    assert.equal(secondAfter.data.steps.length, 2);
    assert.equal(secondAfter.data.steps[0].answerLabel, 'For family');

    const stillSignedIn = await request(server.base, '/api/auth/me', { cookie: firstCookie });
    assert.equal(stillSignedIn.response.status, 200);

    const unknownReset = await request(server.base, '/api/admin/users/missing-user/dialog/reset', {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(unknownReset.response.status, 404);
  });
});

describe('admin users dialog step back', () => {
  let server;
  let mongo;
  let store;
  let devCookie;
  let adminCookie;

  before(async () => {
    server = await startServer();
    mongo = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await mongo.connect();
    store = mongo.db(server.dbName);
    const dev = await login(server.base, DEV_LOGIN, DEV_PASSWORD, 'admin');
    assert.equal(dev.response.status, 200);
    devCookie = dev.cookie;
    const adminCreated = await createUser(server.base, devCookie, {
      login: 'step-admin',
      password: 'admin-secret-1',
      type: 'admin',
    });
    assert.equal(adminCreated.response.status, 201);
    const adminAuth = await login(server.base, 'step-admin', 'admin-secret-1', 'admin');
    assert.equal(adminAuth.response.status, 200);
    adminCookie = adminAuth.cookie;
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
    return created.data.project;
  }

  async function addQuestion(projectId, body) {
    const saved = await request(server.base, `/api/admin/projects/${projectId}/dialogue/questions/${body.id}`, {
      method: 'PUT',
      cookie: devCookie,
      body: {
        text: { ru: body.text, en: body.text, sr: body.text },
        hint: { ru: '', en: '', sr: '' },
        why: { ru: '', en: '', sr: '' },
        phase: 'situation',
        importance: 'medium',
        answerForm: 'buttons',
        freeText: false,
        helpButton: false,
        answers: (body.answers || []).map((answer) => ({
          ...answer,
          label: { ru: answer.label, en: answer.label, sr: answer.label },
          synonyms: { ru: '', en: '', sr: '' },
        })),
        rejectNext: 'END',
      },
    });
    assert.equal(saved.response.status, 200);
  }

  async function makeClient(loginName, projectId, test) {
    const created = await createUser(server.base, devCookie, {
      login: loginName,
      password: 'client-secret-1',
      type: 'client',
      projectId,
      test,
    });
    assert.equal(created.response.status, 201);
    return created.data.user;
  }

  async function walkTestClient(projectId, userId, answers) {
    const started = await request(
      server.base,
      `/api/admin/projects/${projectId}/test-clients/${userId}/start?lang=en`,
      { cookie: devCookie },
    );
    assert.equal(started.response.status, 200);
    for (const answer of answers) {
      const answered = await request(
        server.base,
        `/api/admin/projects/${projectId}/test-clients/${userId}/answer?lang=en`,
        {
          method: 'POST',
          cookie: devCookie,
          body: { type: 'form', questionId: answer.questionId, form: 'buttons', value: answer.value },
        },
      );
      assert.equal(answered.response.status, 200);
    }
  }

  it('undoes the last test-client answer, marks later turns, and refuses a real client', async () => {
    const project = await makeProject('Step back studio');
    for (const id of ['Q-01', 'Q-02', 'Q-03']) {
      const created = await request(server.base, `/api/admin/projects/${project.id}/dialogue/questions`, {
        method: 'POST',
        cookie: devCookie,
        body: { id, text: { ru: id, en: id, sr: id }, phase: 'situation' },
      });
      assert.equal(created.response.status, 201);
    }
    await addQuestion(project.id, {
      id: 'Q-01',
      text: 'Who is it for?',
      answers: [
        { id: 'self', label: 'For myself', does: 'need', next: 'Q-02' },
        { id: 'family', label: 'For family', does: 'need', next: 'Q-02' },
      ],
    });
    await addQuestion(project.id, {
      id: 'Q-02',
      text: 'Which table?',
      answers: [
        { id: 'oak', label: 'Oak', does: 'need', next: 'Q-03' },
        { id: 'white', label: 'White', does: 'need', next: 'Q-03' },
      ],
    });
    await addQuestion(project.id, {
      id: 'Q-03',
      text: 'Which finish?',
      answers: [
        { id: 'matte', label: 'Matte', does: 'need', next: 'END' },
        { id: 'gloss', label: 'Gloss', does: 'need', next: 'END' },
      ],
    });

    const tester = await makeClient('step-tester', project.id, true);
    const real = await makeClient('step-real', project.id, false);
    await walkTestClient(project.id, tester.id, [
      { questionId: 'Q-01', value: 'self' },
      { questionId: 'Q-02', value: 'oak' },
      { questionId: 'Q-03', value: 'matte' },
    ]);

    const before = await request(server.base, `/api/admin/users/${tester.id}/dialog`, { cookie: devCookie });
    assert.equal(before.data.status, 'done');
    assert.equal(before.data.answeredCount, 3);
    const startedAt = before.data.startedAt;
    const turnsBefore = await request(server.base, `/api/admin/projects/${project.id}/turns`, { cookie: devCookie });
    const answerTurnsBefore = turnsBefore.data.turns.filter((item) => item.userId === tester.id && item.packetType !== 'open');
    assert.equal(answerTurnsBefore.length, 3);

    const empty = await makeClient('step-empty', project.id, true);
    const noAnswer = await request(server.base, `/api/admin/users/${empty.id}/dialog/step-back`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(noAnswer.response.status, 409);
    assert.equal(noAnswer.data.error, 'Нет ответа, который можно отменить');

    const deniedAdmin = await request(server.base, `/api/admin/users/${tester.id}/dialog/step-back`, {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(deniedAdmin.response.status, 403);

    const realCookie = await login(server.base, 'step-real', 'client-secret-1', 'client');
    assert.equal(realCookie.response.status, 200);
    await request(server.base, '/api/dialog/start', { cookie: realCookie.cookie });
    const realAnswer = await request(server.base, '/api/dialog/answer', {
      method: 'POST',
      cookie: realCookie.cookie,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'family' },
    });
    assert.equal(realAnswer.response.status, 200);
    const deniedReal = await request(server.base, `/api/admin/users/${real.id}/dialog/step-back`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(deniedReal.response.status, 403);
    assert.equal(deniedReal.data.error, 'Шаг назад доступен только для тестового клиента');
    const realAfter = await request(server.base, `/api/admin/users/${real.id}/dialog`, { cookie: devCookie });
    assert.equal(realAfter.data.answeredCount, 1);

    const journalBefore = await store.collection('journal_conversations').countDocuments({ projectId: project.id });
    const journalEventsBefore = await store.collection('journal_conversations').find({ projectId: project.id }).toArray();

    const stepped = await request(server.base, `/api/admin/users/${tester.id}/dialog/step-back`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(stepped.response.status, 200);
    assert.equal(stepped.data.questionId, 'Q-03');
    assert.equal(stepped.data.answeredCount, 2);
    assert.equal(stepped.data.startedAt, startedAt);

    const afterDone = await request(server.base, `/api/admin/users/${tester.id}/dialog`, { cookie: devCookie });
    assert.equal(afterDone.data.status, 'in-progress');
    assert.equal(afterDone.data.answeredCount, 2);
    assert.equal(afterDone.data.current?.id, 'Q-03');
    assert.equal(afterDone.data.startedAt, startedAt);
    assert.equal(afterDone.data.steps.length, 2);

    const turnsAfter = await request(server.base, `/api/admin/projects/${project.id}/turns`, { cookie: devCookie });
    const testerTurns = turnsAfter.data.turns.filter((item) => item.userId === tester.id);
    const lastAnswerTurn = testerTurns.find((item) => item.summary?.questionId === 'Q-03' && item.packetType === 'answer');
    assert.equal(lastAnswerTurn.undone, true);
    const kept = testerTurns.filter((item) => item.undone !== true && item.packetType !== 'open');
    assert.equal(kept.length, 2);
    const journalAfter = await store.collection('journal_conversations').countDocuments({ projectId: project.id });
    assert.equal(journalAfter, journalBefore);
    const journalEventsAfter = await store.collection('journal_conversations').find({ projectId: project.id }).toArray();
    assert.equal(JSON.stringify(journalEventsAfter), JSON.stringify(journalEventsBefore));

    const again = await request(
      server.base,
      `/api/admin/projects/${project.id}/test-clients/${tester.id}/answer?lang=en`,
      {
        method: 'POST',
        cookie: devCookie,
        body: { type: 'form', questionId: 'Q-03', form: 'buttons', value: 'gloss' },
      },
    );
    assert.equal(again.response.status, 200);
    assert.equal(again.data.done, true);
    const afterNew = await request(server.base, `/api/admin/users/${tester.id}/dialog`, { cookie: devCookie });
    assert.equal(afterNew.data.steps[2].answerId, 'gloss');

    await request(server.base, `/api/admin/users/${tester.id}/dialog/step-back`, {
      method: 'POST',
      cookie: devCookie,
    });
    await request(server.base, `/api/admin/users/${tester.id}/dialog/step-back`, {
      method: 'POST',
      cookie: devCookie,
    });
    const backToFirst = await request(server.base, `/api/admin/users/${tester.id}/dialog/step-back`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(backToFirst.response.status, 200);
    assert.equal(backToFirst.data.questionId, 'Q-01');
    assert.equal(backToFirst.data.answeredCount, 0);
    const firstAgain = await request(server.base, `/api/admin/users/${tester.id}/dialog`, { cookie: devCookie });
    assert.equal(firstAgain.data.answeredCount, 0);
    assert.equal(firstAgain.data.current?.id, 'Q-01');
    assert.equal(firstAgain.data.startedAt, startedAt);

    const noneLeft = await request(server.base, `/api/admin/users/${tester.id}/dialog/step-back`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(noneLeft.response.status, 409);

    await walkTestClient(project.id, tester.id, [{ questionId: 'Q-01', value: 'family' }]);
    const removed = await request(server.base, `/api/admin/projects/${project.id}/dialogue/questions/Q-01`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);
    const missing = await request(server.base, `/api/admin/users/${tester.id}/dialog/step-back`, {
      method: 'POST',
      cookie: devCookie,
    });
    assert.equal(missing.response.status, 409);
    assert.equal(missing.data.error, 'Вопрос последнего ответа больше нет в анкете');
    const unchanged = await request(server.base, `/api/admin/users/${tester.id}/dialog`, { cookie: devCookie });
    assert.equal(unchanged.data.answeredCount, 1);
    assert.equal(unchanged.data.steps[0].questionId, 'Q-01');
  });
});

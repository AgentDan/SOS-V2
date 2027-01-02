import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';
import { createMemoryStorage } from '../../storage/memory.js';

const DEV_LOGIN = 'testdev';
const DEV_PASSWORD = 'dev-password-1';
const TEST_MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';

async function startServer() {
  const sessionDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'sos-dialogue-'));
  const dbName = `sos_test_${randomBytes(4).toString('hex')}`;
  const app = await createApp({
    sessionDir,
    mongoUri: TEST_MONGO_URI,
    mongoDbName: dbName,
    devLogin: DEV_LOGIN,
    devPassword: DEV_PASSWORD,
    clearDevPassword: false,
    serveStatic: false,
    storage: createMemoryStorage(),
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
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers,
    body: payload,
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

async function login(base, loginName, password) {
  return request(base, '/api/auth/login', {
    method: 'POST',
    body: { login: loginName, password, app: 'admin' },
  });
}

function dialoguePath(projectId, questionId) {
  const root = `/api/admin/projects/${projectId}/dialogue`;
  return questionId ? `${root}/questions/${questionId}` : root;
}

function sameTexts(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  const text = typeof value === 'string' ? value : '';
  return { ru: text, en: text, sr: text };
}

function card(overrides = {}) {
  const next = {
    text: 'How many monitors will you use?',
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

describe('dialogue', () => {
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

  async function makeProject(name) {
    const created = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name },
    });
    assert.equal(created.response.status, 201);
    return created.data.project.id;
  }

  async function addQuestion(projectId, body) {
    return request(server.base, `${dialoguePath(projectId)}/questions`, {
      method: 'POST',
      cookie: devCookie,
      body: { ...body, text: sameTexts(body.text) },
    });
  }

  it('returns an empty list, then creates, reads and saves a card in position order', async () => {
    const projectId = await makeProject('Dialogue studio');
    const empty = await request(server.base, dialoguePath(projectId), { cookie: devCookie });
    assert.equal(empty.response.status, 200);
    assert.deepEqual(empty.data.questions, []);

    const first = await addQuestion(projectId, { id: 'Q-01', text: '  Who is it for?  ', phase: 'situation' });
    assert.equal(first.response.status, 201);
    assert.equal(first.data.question.id, 'Q-01');
    assert.deepEqual(first.data.question.text, {
      ru: 'Who is it for?',
      en: 'Who is it for?',
      sr: 'Who is it for?',
    });
    assert.equal(first.data.question.phase, 'situation');
    assert.deepEqual(first.data.question.hint, { ru: '', en: '', sr: '' });
    assert.deepEqual(first.data.question.why, { ru: '', en: '', sr: '' });
    assert.equal(first.data.question.importance, 'medium');
    assert.equal(first.data.question.answerForm, 'buttons');
    assert.equal(first.data.question.freeText, false);
    assert.equal(first.data.question.helpButton, false);
    assert.deepEqual(first.data.question.answers, []);
    assert.equal(first.data.question.rejectNext, 'END');
    assert.equal(first.data.question.position, 1);

    const second = await addQuestion(projectId, { id: 'SHOW', text: 'Is everything right?', phase: 'confirmation' });
    assert.equal(second.response.status, 201);
    assert.equal(second.data.question.position, 2);

    const listed = await request(server.base, dialoguePath(projectId), { cookie: devCookie });
    assert.deepEqual(listed.data.questions.map((question) => question.id), ['Q-01', 'SHOW']);

    const saved = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Who is this desk for?',
        hint: 'Pick one',
        why: 'Layout depends on the user',
        phase: 'situation',
        importance: 'high',
        extra: 'drop me',
        answers: [
          { id: 'a1', label: 'Me', synonyms: 'myself', does: 'need', next: 'SHOW', need: 'skip', importance: 'high' },
          { id: 'a2', label: 'Someone else', synonyms: '', does: 'need', next: 'END' },
        ],
      }),
    });
    assert.equal(saved.response.status, 200);
    assert.equal(saved.data.question.id, 'Q-01');
    assert.deepEqual(saved.data.question.text, {
      ru: 'Who is this desk for?',
      en: 'Who is this desk for?',
      sr: 'Who is this desk for?',
    });
    assert.equal(saved.data.question.answers.length, 2);
    assert.equal(Object.hasOwn(saved.data.question.answers[0], 'need'), false);
    assert.equal(Object.hasOwn(saved.data.question.answers[0], 'importance'), false);
    assert.equal(saved.data.question.position, 1);

    const again = await request(server.base, dialoguePath(projectId), { cookie: devCookie });
    assert.equal(again.data.questions[0].text.en, 'Who is this desk for?');
    assert.equal(again.data.questions[0].answers[0].next, 'SHOW');
    assert.equal(again.data.questions[0].answers[0].productId, '');
  });

  it('saves a Set a model answer and rejects a missing, foreign or bare product', async () => {
    const projectId = await makeProject('Dialogue models');
    const otherId = await makeProject('Dialogue other');
    await addQuestion(projectId, { id: 'Q-01', text: 'Which table?', phase: 'needs' });

    const type = await request(server.base, `/api/admin/projects/${projectId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    assert.equal(type.response.status, 201);
    const otherType = await request(server.base, `/api/admin/projects/${otherId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    assert.equal(otherType.response.status, 201);

    const uploaded = await request(
      server.base,
      `/api/admin/projects/${projectId}/models?${new URLSearchParams({ name: 'Desk A', filename: 'desk.glb' })}`,
      { method: 'POST', cookie: devCookie, raw: true, body: cube() },
    );
    assert.equal(uploaded.response.status, 201);

    const withModel = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-A',
        name: sameTexts('Straight'),
        typeId: type.data.type.id,
        priceEur: 100,
        modelId: uploaded.data.model.id,
      },
    });
    assert.equal(withModel.response.status, 201);
    const productId = withModel.data.product.id;

    const bare = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-B',
        name: sameTexts('Bare'),
        typeId: type.data.type.id,
        priceEur: 80,
      },
    });
    assert.equal(bare.response.status, 201);

    const foreign = await request(server.base, `/api/admin/projects/${otherId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-X',
        name: sameTexts('Other'),
        typeId: otherType.data.type.id,
        priceEur: 90,
      },
    });
    assert.equal(foreign.response.status, 201);

    const saved = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which table?',
        answers: [
          { id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId, next: 'END' },
          { id: 'a2', label: 'Skip', synonyms: '', does: 'need', productId: ' leftover ', next: 'END' },
        ],
      }),
    });
    assert.equal(saved.response.status, 200);
    assert.equal(saved.data.question.answers[0].does, 'model');
    assert.equal(saved.data.question.answers[0].productId, productId);
    assert.equal(saved.data.question.answers[1].does, 'need');
    assert.equal(saved.data.question.answers[1].productId, '');

    const listed = await request(server.base, dialoguePath(projectId), { cookie: devCookie });
    assert.equal(listed.data.questions[0].answers[0].productId, productId);

    const missingProduct = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which table?',
        answers: [{ id: 'a1', label: 'Straight', synonyms: '', does: 'model', next: 'END' }],
      }),
    });
    assert.equal(missingProduct.response.status, 400);
    assert.equal(missingProduct.data.field, 'answers.0.productId');
    assert.equal(missingProduct.data.error, 'Choose a product for this answer');

    const unknownProduct = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which table?',
        answers: [{ id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId: 'missing', next: 'END' }],
      }),
    });
    assert.equal(unknownProduct.response.status, 400);
    assert.equal(unknownProduct.data.error, 'This product does not exist in this project');

    const foreignProduct = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which table?',
        answers: [{
          id: 'a1',
          label: 'Straight',
          synonyms: '',
          does: 'model',
          productId: foreign.data.product.id,
          next: 'END',
        }],
      }),
    });
    assert.equal(foreignProduct.response.status, 400);
    assert.equal(foreignProduct.data.error, 'This product does not exist in this project');

    const noModel = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which table?',
        answers: [{
          id: 'a1',
          label: 'Straight',
          synonyms: '',
          does: 'model',
          productId: bare.data.product.id,
          next: 'END',
        }],
      }),
    });
    assert.equal(noModel.response.status, 400);
    assert.equal(noModel.data.error, 'This product has no 3D model yet');

    const unknownDoes = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which table?',
        answers: [{ id: 'a1', label: 'Straight', synonyms: '', does: 'scene', next: 'END' }],
      }),
    });
    assert.equal(unknownDoes.response.status, 400);
    assert.equal(unknownDoes.data.field, 'answers.0.does');
    assert.equal(unknownDoes.data.error, 'Answer action must be need or model');
  });

  it('stores productId on the client profile and continues if the product is gone', async () => {
    const projectId = await makeProject('Dialogue client model');
    await addQuestion(projectId, { id: 'Q-01', text: 'Which table?', phase: 'needs' });
    const type = await request(server.base, `/api/admin/projects/${projectId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    assert.equal(type.response.status, 201);
    const uploaded = await request(
      server.base,
      `/api/admin/projects/${projectId}/models?${new URLSearchParams({ name: 'Desk A', filename: 'desk.glb' })}`,
      { method: 'POST', cookie: devCookie, raw: true, body: cube() },
    );
    assert.equal(uploaded.response.status, 201);
    const product = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-A',
        name: sameTexts('Straight'),
        typeId: type.data.type.id,
        priceEur: 100,
        modelId: uploaded.data.model.id,
      },
    });
    assert.equal(product.response.status, 201);
    const saved = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which table?',
        answers: [
          { id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId: product.data.product.id, next: 'END' },
        ],
      }),
    });
    assert.equal(saved.response.status, 200);

    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'dialog-model-client', password: 'password1', type: 'client', projectId },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: 'dialog-model-client', password: 'password1', app: 'client' },
    });
    assert.equal(signedIn.response.status, 200);

    const started = await request(server.base, '/api/dialog/start', { cookie: signedIn.cookie });
    assert.equal(started.response.status, 200);
    assert.deepEqual(started.data.question.options, [{ id: 'a1', label: 'Straight' }]);

    const answered = await request(server.base, '/api/dialog/answer', {
      method: 'POST',
      cookie: signedIn.cookie,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'a1' },
    });
    assert.equal(answered.response.status, 200);
    assert.equal(answered.data.done, true);

    const stored = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await stored.connect();
    const profile = await stored.db(server.dbName).collection('client_profiles').findOne({
      userId: client.data.user.id,
      projectId,
    });
    await stored.close();
    assert.equal(profile.answers[0].productId, product.data.product.id);

    const goneClient = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'dialog-model-gone', password: 'password1', type: 'client', projectId },
    });
    assert.equal(goneClient.response.status, 201);
    const removed = await request(server.base, `/api/admin/projects/${projectId}/products/${product.data.product.id}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 204);
    const goneIn = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: 'dialog-model-gone', password: 'password1', app: 'client' },
    });
    assert.equal(goneIn.response.status, 200);
    await request(server.base, '/api/dialog/start', { cookie: goneIn.cookie });
    const continued = await request(server.base, '/api/dialog/answer', {
      method: 'POST',
      cookie: goneIn.cookie,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'a1' },
    });
    assert.equal(continued.response.status, 200);
    assert.equal(continued.data.done, true);

    const afterDelete = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await afterDelete.connect();
    const goneProfile = await afterDelete.db(server.dbName).collection('client_profiles').findOne({
      userId: goneClient.data.user.id,
      projectId,
    });
    await afterDelete.close();
    assert.equal(goneProfile.answers[0].productId, null);
  });

  it('saves questionnaire texts in English, Serbian and Russian and serves them to the client', async () => {
    const projectId = await makeProject('Dialogue languages');
    await addQuestion(projectId, { id: 'Q-01', text: 'Who is it for?', phase: 'situation' });
    const saved = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: { en: 'Who is it for?', sr: 'Za koga je?', ru: 'Для кого?' },
        hint: { en: 'Pick one', sr: 'Izaberite', ru: 'Выберите' },
        why: { en: 'Layout', sr: 'Raspored', ru: 'Планировка' },
        phase: 'situation',
        answers: [
          {
            id: 'a1',
            label: { en: 'Me', sr: 'Ja', ru: 'Я' },
            synonyms: { en: 'myself', sr: 'sebe', ru: 'себе' },
            does: 'need',
            next: 'END',
          },
          {
            id: 'a2',
            label: { en: 'Us', sr: 'Mi', ru: 'Мы' },
            synonyms: { en: '', sr: '', ru: '' },
            does: 'need',
            next: 'END',
          },
        ],
      }),
    });
    assert.equal(saved.response.status, 200);
    assert.equal(saved.data.question.text.ru, 'Для кого?');
    assert.equal(saved.data.question.answers[0].label.sr, 'Ja');

    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'dialog-lang-client', password: 'password1', type: 'client', projectId },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: 'dialog-lang-client', password: 'password1', app: 'client' },
    });
    assert.equal(signedIn.response.status, 200);

    const russian = await request(server.base, '/api/dialog/start?lang=ru', { cookie: signedIn.cookie });
    assert.equal(russian.response.status, 200);
    assert.equal(russian.data.reply, 'Выберите');
    assert.equal(russian.data.question.text, 'Для кого?');
    assert.deepEqual(russian.data.question.options, [
      { id: 'a1', label: 'Я' },
      { id: 'a2', label: 'Мы' },
    ]);

    const serbian = await request(server.base, '/api/dialog/start?lang=sr', { cookie: signedIn.cookie });
    assert.equal(serbian.data.question.text, 'Za koga je?');
    assert.equal(serbian.data.question.options[0].label, 'Ja');

    const answered = await request(server.base, '/api/dialog/answer?lang=ru', {
      method: 'POST',
      cookie: signedIn.cookie,
      body: { type: 'text', text: 'себе' },
    });
    assert.equal(answered.response.status, 200);
    assert.equal(answered.data.done, true);
  });

  it('rejects a bad id, a duplicate, empty text, unknown phase, unknown next and too many answers', async () => {
    const projectId = await makeProject('Dialogue errors');
    await addQuestion(projectId, { id: 'Q-01', text: 'Start', phase: 'situation' });

    const badId = await addQuestion(projectId, { id: 'q-01', text: 'Bad', phase: 'situation' });
    assert.equal(badId.response.status, 400);
    assert.equal(badId.data.field, 'id');

    const duplicate = await addQuestion(projectId, { id: 'Q-01', text: 'Again', phase: 'situation' });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.data.field, 'id');

    const emptyText = await addQuestion(projectId, { id: 'Q-02', text: '  ', phase: 'situation' });
    assert.equal(emptyText.response.status, 400);
    assert.equal(emptyText.data.field, 'text.ru');

    const badPhase = await addQuestion(projectId, { id: 'Q-02', text: 'Height', phase: 'other' });
    assert.equal(badPhase.response.status, 400);
    assert.equal(badPhase.data.field, 'phase');

    await addQuestion(projectId, { id: 'Q-02', text: 'Height', phase: 'situation' });

    const unknownNext = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Start',
        phase: 'situation',
        answers: [{ id: 'a1', label: 'Yes', synonyms: '', does: 'need', next: 'MISSING' }],
      }),
    });
    assert.equal(unknownNext.response.status, 400);
    assert.equal(unknownNext.data.field, 'answers.0.next');

    const tooMany = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Start',
        phase: 'situation',
        answers: Array.from({ length: 201 }, (_, index) => ({
          id: `a${index + 1}`,
          label: `Answer ${index + 1}`,
          synonyms: '',
          does: 'need',
          next: 'END',
        })),
      }),
    });
    assert.equal(tooMany.response.status, 400);
    assert.equal(tooMany.data.field, 'answers');

    const duplicateAnswer = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Start',
        phase: 'situation',
        answers: [
          { id: 'a1', label: 'Yes', synonyms: '', does: 'need', next: 'END' },
          { id: 'a1', label: 'No', synonyms: '', does: 'need', next: 'END' },
        ],
      }),
    });
    assert.equal(duplicateAnswer.response.status, 400);
    assert.equal(duplicateAnswer.data.field, 'answers.1.id');
  });

  it('deletes a question, blocks delete when another question points to it, and 404s a missing project', async () => {
    const projectId = await makeProject('Dialogue delete');
    await addQuestion(projectId, { id: 'Q-01', text: 'Start', phase: 'situation' });
    await addQuestion(projectId, { id: 'Q-02', text: 'Next', phase: 'needs' });
    await addQuestion(projectId, { id: 'Q-03', text: 'Later', phase: 'needs' });

    const linked = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Start',
        phase: 'situation',
        answers: [{ id: 'a1', label: 'Go', synonyms: '', does: 'need', next: 'Q-02' }],
      }),
    });
    assert.equal(linked.response.status, 200);

    const alsoLinked = await request(server.base, dialoguePath(projectId, 'Q-03'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Later',
        phase: 'needs',
        rejectNext: 'Q-02',
      }),
    });
    assert.equal(alsoLinked.response.status, 200);

    const blocked = await request(server.base, dialoguePath(projectId, 'Q-02'), {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(blocked.response.status, 409);
    assert.equal(blocked.data.error, 'Q-02 is used as a next step by Q-01, Q-03');

    const self = await request(server.base, dialoguePath(projectId, 'Q-03'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Later',
        phase: 'needs',
        answers: [{ id: 'a1', label: 'Stay', synonyms: '', does: 'need', next: 'Q-03' }],
        rejectNext: 'Q-03',
      }),
    });
    assert.equal(self.response.status, 200);
    const removedSelf = await request(server.base, dialoguePath(projectId, 'Q-03'), {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removedSelf.response.status, 200);
    assert.deepEqual(removedSelf.data, { ok: true });

    const missingQuestion = await request(server.base, dialoguePath(projectId, 'Q-03'), {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(missingQuestion.response.status, 404);
    assert.equal(missingQuestion.data.error, 'Question not found');

    const missingProject = await request(server.base, dialoguePath(randomUUID()), { cookie: devCookie });
    assert.equal(missingProject.response.status, 404);
    assert.equal(missingProject.data.error, 'Project not found');
  });

  it('stops at 1000 questions and removes questions with the project', async () => {
    const projectId = await makeProject('Dialogue limit');
    const now = new Date().toISOString();
    const seeded = Array.from({ length: 999 }, (_, index) => {
      const number = index + 1;
      const text = `Question ${number}`;
      return {
        projectId,
        id: `Q-${String(number).padStart(3, '0')}`,
        position: number,
        createdAt: now,
        updatedAt: now,
        text: { ru: text, en: text, sr: text },
        hint: { ru: '', en: '', sr: '' },
        why: { ru: '', en: '', sr: '' },
        phase: 'situation',
        importance: 'medium',
        answerForm: 'buttons',
        freeText: false,
        helpButton: false,
        answers: [],
        rejectNext: 'END',
      };
    });
    const directSeed = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await directSeed.connect();
    await directSeed.db(server.dbName).collection('dialogue_questions').insertMany(seeded);
    await directSeed.close();

    const thousandth = await addQuestion(projectId, {
      id: 'Q-1000',
      text: 'Question 1000',
      phase: 'situation',
    });
    assert.equal(thousandth.response.status, 201);
    const overflow = await addQuestion(projectId, { id: 'Q-LAST', text: 'Too many', phase: 'needs' });
    assert.equal(overflow.response.status, 400);
    assert.equal(overflow.data.field, 'id');
    assert.equal(overflow.data.error, 'A project can have up to 1000 questions');

    const removed = await request(server.base, `/api/admin/projects/${projectId}`, {
      method: 'DELETE',
      cookie: devCookie,
    });
    assert.equal(removed.response.status, 200);
    const direct = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await direct.connect();
    const left = await direct.db(server.dbName).collection('dialogue_questions').countDocuments({ projectId });
    await direct.close();
    assert.equal(left, 0);
  });

  it('saves three languages, rejects an empty Serbian text, and reads an old string as Russian', async () => {
    const projectId = await makeProject('Dialogue three langs');
    const created = await addQuestion(projectId, {
      id: 'Q-05',
      text: { ru: 'Для кого?', en: 'Who is it for?', sr: 'Za koga je?' },
      phase: 'situation',
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.data.question.text.sr, 'Za koga je?');

    const missingSr = await request(server.base, dialoguePath(projectId, 'Q-05'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: { ru: 'Для кого?', en: 'Who is it for?', sr: '' },
        phase: 'situation',
      }),
    });
    assert.equal(missingSr.response.status, 400);
    assert.equal(missingSr.data.field, 'text.sr');
    assert.equal(missingSr.data.error, 'Question text is required in all 3 languages');

    const emptyHint = await request(server.base, dialoguePath(projectId, 'Q-05'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: { ru: 'Для кого?', en: 'Who is it for?', sr: 'Za koga je?' },
        hint: { ru: '', en: '', sr: '' },
        phase: 'situation',
      }),
    });
    assert.equal(emptyHint.response.status, 200);

    const partialHint = await request(server.base, dialoguePath(projectId, 'Q-05'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: { ru: 'Для кого?', en: 'Who is it for?', sr: 'Za koga je?' },
        hint: { ru: 'Выберите', en: '', sr: '' },
        phase: 'situation',
      }),
    });
    assert.equal(partialHint.response.status, 400);
    assert.equal(partialHint.data.error, 'Hint must be filled in all 3 languages or left empty');

    const direct = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await direct.connect();
    await direct.db(server.dbName).collection('dialogue_questions').updateOne(
      { projectId, id: 'Q-05' },
      { $set: { text: 'Старый текст', hint: 'Подсказка', why: '', answers: [] } },
    );
    await direct.close();

    const listed = await request(server.base, dialoguePath(projectId), { cookie: devCookie });
    assert.deepEqual(listed.data.questions[0].text, { ru: 'Старый текст', en: '', sr: '' });
    assert.deepEqual(listed.data.questions[0].hint, { ru: 'Подсказка', en: '', sr: '' });
  });

  it('saves a question with 200 answers at the maximum text lengths', async () => {
    const projectId = await makeProject('Dialogue 200 answers');
    await addQuestion(projectId, { id: 'Q-01', text: 'Start', phase: 'situation' });
    const label = 'L'.repeat(60);
    const synonyms = 'S'.repeat(200);
    const answers = Array.from({ length: 200 }, (_, index) => ({
      id: `a${index + 1}`,
      label: { ru: label, en: label, sr: label },
      synonyms: { ru: synonyms, en: synonyms, sr: synonyms },
      does: 'need',
      next: 'END',
    }));
    const body = card({
      text: 'Start',
      phase: 'situation',
      answers,
    });
    assert.equal(JSON.stringify(body).length > 10 * 1024, true);

    const saved = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body,
    });
    assert.equal(saved.response.status, 200);
    assert.equal(saved.data.question.answers.length, 200);
    assert.equal(saved.data.question.answers[0].label.ru, label);
    assert.equal(saved.data.question.answers[199].synonyms.sr, synonyms);
  });

  it('rejects 201 answers with field answers', async () => {
    const projectId = await makeProject('Dialogue 201 answers');
    await addQuestion(projectId, { id: 'Q-01', text: 'Start', phase: 'situation' });
    const tooMany = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Start',
        phase: 'situation',
        answers: Array.from({ length: 201 }, (_, index) => ({
          id: `a${index + 1}`,
          label: `Answer ${index + 1}`,
          synonyms: '',
          does: 'need',
          next: 'END',
        })),
      }),
    });
    assert.equal(tooMany.response.status, 400);
    assert.equal(tooMany.data.field, 'answers');
    assert.equal(tooMany.data.error, 'A question can have up to 200 answers');
  });

  it('still rejects another route whose body is larger than 10kb', async () => {
    const huge = await request(server.base, '/api/admin/projects', {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Huge body', extra: 'x'.repeat(12 * 1024) },
    });
    assert.equal(huge.response.status, 413);
    assert.equal(huge.data.error, 'Request body is too large');
  });

  it('lists need keys with the same rights as the questionnaire', async () => {
    const projectId = await makeProject('Dialogue need keys');
    const listed = await request(server.base, `${dialoguePath(projectId)}/need-keys`, { cookie: devCookie });
    assert.equal(listed.response.status, 200);
    assert.equal(listed.data.keys.length, 11);
    assert.equal(listed.data.keys[0].key, 'desk.width');
    assert.equal(listed.data.keys[0].label, 'Ширина стола');
    assert.equal(listed.data.keys.find((item) => item.key === 'priority').options[0], 'спина');

    const anonymous = await request(server.base, `${dialoguePath(projectId)}/need-keys`);
    assert.equal(anonymous.response.status, 401);
  });

  it('saves needs on need and model answers and keeps old cards without needs', async () => {
    const projectId = await makeProject('Dialogue needs');
    await addQuestion(projectId, { id: 'Q-01', text: 'Which desk?', phase: 'needs' });

    const saved = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which desk?',
        answers: [
          {
            id: 'a1',
            label: 'Wide',
            synonyms: '',
            does: 'need',
            next: 'END',
            needs: [
              { key: 'desk.width', op: '>=', value: 140, level: 'high' },
              { key: 'monitor.arm', op: '=', value: 2, level: 'medium' },
            ],
          },
          {
            id: 'a2',
            label: 'Skip',
            synonyms: '',
            does: 'need',
            next: 'END',
          },
        ],
      }),
    });
    assert.equal(saved.response.status, 200);
    assert.deepEqual(saved.data.question.answers[0].needs, [
      { key: 'desk.width', op: '>=', value: 140, level: 'high' },
      { key: 'monitor.arm', op: '=', value: 2, level: 'medium' },
    ]);
    assert.deepEqual(saved.data.question.answers[1].needs, []);

    const listed = await request(server.base, dialoguePath(projectId), { cookie: devCookie });
    assert.deepEqual(listed.data.questions[0].answers[0].needs, saved.data.question.answers[0].needs);

    const unknown = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which desk?',
        answers: [{
          id: 'a1',
          label: 'Wide',
          synonyms: '',
          does: 'need',
          next: 'END',
          needs: [{ key: 'desk.color', op: '=', value: 1, level: 'high' }],
        }],
      }),
    });
    assert.equal(unknown.response.status, 400);
    assert.equal(unknown.data.field, 'answers.0.needs.0.key');
    assert.equal(unknown.data.error, 'Need key is not in the list');

    const badValue = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which desk?',
        answers: [{
          id: 'a1',
          label: 'Wide',
          synonyms: '',
          does: 'need',
          next: 'END',
          needs: [{ key: 'desk.width', op: '>=', value: 'wide', level: 'high' }],
        }],
      }),
    });
    assert.equal(badValue.response.status, 400);
    assert.equal(badValue.data.field, 'answers.0.needs.0.value');
    assert.equal(badValue.data.error, 'Need value must be a number greater than 0');

    const repeated = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which desk?',
        answers: [{
          id: 'a1',
          label: 'Wide',
          synonyms: '',
          does: 'need',
          next: 'END',
          needs: [
            { key: 'budget', op: '<=', value: 500, level: 'high' },
            { key: 'budget', op: '=', value: 400, level: 'low' },
          ],
        }],
      }),
    });
    assert.equal(repeated.response.status, 400);
    assert.equal(repeated.data.field, 'answers.0.needs.1.key');
    assert.equal(repeated.data.error, 'This need key is already used in this answer');

    const stillSaved = await request(server.base, dialoguePath(projectId), { cookie: devCookie });
    assert.equal(stillSaved.data.questions[0].answers[0].needs.length, 2);

    const type = await request(server.base, `/api/admin/projects/${projectId}/types`, {
      method: 'POST',
      cookie: devCookie,
      body: { name: 'Desk' },
    });
    const uploaded = await request(
      server.base,
      `/api/admin/projects/${projectId}/models?${new URLSearchParams({ name: 'Desk A', filename: 'desk.glb' })}`,
      { method: 'POST', cookie: devCookie, raw: true, body: cube() },
    );
    const product = await request(server.base, `/api/admin/projects/${projectId}/products`, {
      method: 'POST',
      cookie: devCookie,
      body: {
        sku: 'DESK-N',
        name: sameTexts('Straight'),
        typeId: type.data.type.id,
        priceEur: 100,
        modelId: uploaded.data.model.id,
      },
    });
    const withModel = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      cookie: devCookie,
      body: card({
        text: 'Which desk?',
        answers: [{
          id: 'a1',
          label: 'Straight',
          synonyms: '',
          does: 'model',
          productId: product.data.product.id,
          next: 'END',
          needs: [{ key: 'desk.standing', op: '=', value: false, level: 'high' }],
        }],
      }),
    });
    assert.equal(withModel.response.status, 200);
    assert.deepEqual(withModel.data.question.answers[0].needs, [
      { key: 'desk.standing', op: '=', value: false, level: 'high' },
    ]);

    const client = await request(server.base, '/api/admin/users', {
      method: 'POST',
      cookie: devCookie,
      body: { login: 'dialog-needs-client', password: 'password1', type: 'client', projectId },
    });
    assert.equal(client.response.status, 201);
    const signedIn = await request(server.base, '/api/auth/login', {
      method: 'POST',
      body: { login: 'dialog-needs-client', password: 'password1', app: 'client' },
    });
    const started = await request(server.base, '/api/dialog/start', { cookie: signedIn.cookie });
    assert.equal(started.response.status, 200);
    assert.deepEqual(started.data.question.options, [{ id: 'a1', label: 'Straight' }]);
    const answered = await request(server.base, '/api/dialog/answer', {
      method: 'POST',
      cookie: signedIn.cookie,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'a1' },
    });
    assert.equal(answered.response.status, 200);
    assert.equal(answered.data.done, true);

    const stored = new MongoClient(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await stored.connect();
    const profile = await stored.db(server.dbName).collection('client_profiles').findOne({
      userId: client.data.user.id,
      projectId,
    });
    await stored.db(server.dbName).collection('dialogue_questions').updateOne(
      { projectId, id: 'Q-01' },
      { $unset: { 'answers.0.needs': '' } },
    );
    await stored.close();
    assert.equal(profile.answers[0].answerId, 'a1');
    assert.equal(Object.hasOwn(profile, 'needs'), false);
    assert.equal(Object.hasOwn(profile.answers[0], 'needs'), false);

    const legacy = await request(server.base, dialoguePath(projectId), { cookie: devCookie });
    assert.deepEqual(legacy.data.questions[0].answers[0].needs, []);
  });

  it('returns 401 for a large question save without login', async () => {
    const projectId = await makeProject('Dialogue unauth put');
    await addQuestion(projectId, { id: 'Q-01', text: 'Start', phase: 'situation' });
    const body = card({
      text: 'Start',
      phase: 'situation',
      answers: Array.from({ length: 40 }, (_, index) => ({
        id: `a${index + 1}`,
        label: 'L'.repeat(60),
        synonyms: 'S'.repeat(200),
        does: 'need',
        next: 'END',
      })),
    });
    assert.equal(JSON.stringify(body).length > 10 * 1024, true);
    const large = await request(server.base, dialoguePath(projectId, 'Q-01'), {
      method: 'PUT',
      body,
    });
    assert.equal(large.response.status, 401);
  });
});

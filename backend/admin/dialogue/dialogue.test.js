import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../../app.js';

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

function card(overrides = {}) {
  return {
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
      body,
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
    assert.equal(first.data.question.text, 'Who is it for?');
    assert.equal(first.data.question.phase, 'situation');
    assert.equal(first.data.question.hint, '');
    assert.equal(first.data.question.why, '');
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
    assert.equal(saved.data.question.text, 'Who is this desk for?');
    assert.equal(saved.data.question.answers.length, 2);
    assert.equal(Object.hasOwn(saved.data.question.answers[0], 'need'), false);
    assert.equal(Object.hasOwn(saved.data.question.answers[0], 'importance'), false);
    assert.equal(saved.data.question.position, 1);

    const again = await request(server.base, dialoguePath(projectId), { cookie: devCookie });
    assert.equal(again.data.questions[0].text, 'Who is this desk for?');
    assert.equal(again.data.questions[0].answers[0].next, 'SHOW');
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
    assert.equal(emptyText.data.field, 'text');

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
        answers: Array.from({ length: 11 }, (_, index) => ({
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

  it('stops at 100 questions and removes questions with the project', async () => {
    const projectId = await makeProject('Dialogue limit');
    for (let index = 1; index <= 100; index += 1) {
      const created = await addQuestion(projectId, {
        id: `Q-${String(index).padStart(2, '0')}`,
        text: `Question ${index}`,
        phase: 'situation',
      });
      assert.equal(created.response.status, 201, `create ${index}`);
    }
    const overflow = await addQuestion(projectId, { id: 'Q-LAST', text: 'Too many', phase: 'needs' });
    assert.equal(overflow.response.status, 400);
    assert.equal(overflow.data.field, 'id');
    assert.equal(overflow.data.error, 'A project can have up to 100 questions');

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
});

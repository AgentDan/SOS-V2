import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createDialogRoutes } from './routes.js';
import { createDialogService } from './service.js';

async function withServer(user, service, run) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.use((req, _res, next) => {
    req.user = user;
    next();
  });
  app.use('/api/dialog', createDialogRoutes({ service }));
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

async function request(base, pathname, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  return { response, data };
}

function fakeService(calls) {
  return {
    async start(input) {
      calls.push({ method: 'start', input });
      return { reply: 'start', question: { id: 'Q-01' }, done: false };
    },
    async answer(input) {
      calls.push({ method: 'answer', input });
      return { reply: 'next', question: { id: 'Q-02' }, done: false };
    },
    async restart(input) {
      calls.push({ method: 'restart', input });
      return { reply: 'start', question: { id: 'Q-01' }, done: false };
    },
  };
}

describe('dialog routes', () => {
  it('returns 409 when the user has no project', async () => {
    const calls = [];
    await withServer({ id: 'u1', projectId: null }, fakeService(calls), async (base) => {
      const started = await request(base, '/api/dialog/start');
      assert.equal(started.response.status, 409);
      assert.deepEqual(started.data, { error: 'Пользователь не привязан к проекту' });
      const answered = await request(base, '/api/dialog/answer', {
        method: 'POST',
        body: { type: 'text', text: 'да' },
      });
      assert.equal(answered.response.status, 409);
      assert.equal(calls.length, 0);
    });
  });

  it('takes the client id from the session even if the body has another userId', async () => {
    const calls = [];
    await withServer({ id: 'session-user', projectId: 'p1' }, fakeService(calls), async (base) => {
      const answered = await request(base, '/api/dialog/answer', {
        method: 'POST',
        body: {
          type: 'form',
          questionId: 'Q-01',
          form: 'buttons',
          value: 'a1',
          userId: 'other-user',
          clientId: 'other-client',
          projectId: 'other-project',
        },
      });
      assert.equal(answered.response.status, 200);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].input.userId, 'session-user');
      assert.equal(calls[0].input.projectId, 'p1');
      assert.equal(calls[0].input.body.userId, undefined);
    });
  });

  it('rejects invalid body types', async () => {
    const calls = [];
    await withServer({ id: 'u1', projectId: 'p1' }, fakeService(calls), async (base) => {
      const missing = await request(base, '/api/dialog/answer', {
        method: 'POST',
        body: { text: 'да' },
      });
      assert.equal(missing.response.status, 400);

      const nested = await request(base, '/api/dialog/answer', {
        method: 'POST',
        body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: { id: 'a1' } },
      });
      assert.equal(nested.response.status, 400);

      const badText = await request(base, '/api/dialog/answer', {
        method: 'POST',
        body: { type: 'text', text: { value: 'да' } },
      });
      assert.equal(badText.response.status, 400);

      const badType = await request(base, '/api/dialog/answer', {
        method: 'POST',
        body: { type: 1, text: 'да' },
      });
      assert.equal(badType.response.status, 400);

      assert.equal(calls.length, 0);
    });
  });

  it('reads lang from the query and treats an unknown value as Russian', async () => {
    const calls = [];
    await withServer({ id: 'u1', projectId: 'p1' }, fakeService(calls), async (base) => {
      await request(base, '/api/dialog/start?lang=sr');
      await request(base, '/api/dialog/start?lang=de');
      await request(base, '/api/dialog/restart?lang=en', { method: 'POST' });
      assert.equal(calls[0].input.lang, 'sr');
      assert.equal(calls[1].input.lang, 'ru');
      assert.equal(calls[2].input.lang, 'en');
    });
  });

  it('does not send does or productId in client question options', async () => {
    const profiles = {
      docs: new Map(),
      async get(userId, projectId) {
        return this.docs.get(`${userId}::${projectId}`) || null;
      },
      async save(profile) {
        this.docs.set(`${profile.userId}::${profile.projectId}`, profile);
        return profile;
      },
      async reset(userId, projectId) {
        this.docs.delete(`${userId}::${projectId}`);
      },
    };
    const questions = {
      async list() {
        return [{
          projectId: 'p1',
          id: 'Q-01',
          position: 1,
          text: 'Which table?',
          hint: '',
          answerForm: 'buttons',
          answers: [
            { id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId: 'desk-a', next: 'END' },
          ],
        }];
      },
    };
    const service = createDialogService({
      profiles,
      questions,
      findProduct: async () => ({ id: 'desk-a', modelId: 'm1' }),
    });
    await withServer({ id: 'u1', projectId: 'p1' }, service, async (base) => {
      const started = await request(base, '/api/dialog/start');
      assert.equal(started.response.status, 200);
      assert.deepEqual(started.data.question.options, [{ id: 'a1', label: 'Straight' }]);
      assert.equal(Object.hasOwn(started.data.question.options[0], 'does'), false);
      assert.equal(Object.hasOwn(started.data.question.options[0], 'productId'), false);
    });
  });
});

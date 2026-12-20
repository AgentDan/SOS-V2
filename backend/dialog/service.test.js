import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDialogService, DialogFault } from './service.js';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createMemoryProfiles() {
  const docs = new Map();
  const key = (userId, projectId) => `${userId}::${projectId}`;
  return {
    async get(userId, projectId) {
      const found = docs.get(key(userId, projectId));
      return found ? clone(found) : null;
    },
    async save(profile) {
      const stored = clone(profile);
      docs.set(key(profile.userId, profile.projectId), stored);
      return clone(stored);
    },
    async reset(userId, projectId) {
      docs.delete(key(userId, projectId));
    },
  };
}

function createMemoryQuestions(list) {
  return {
    async list(projectId) {
      return list
        .filter((question) => question.projectId === projectId)
        .slice()
        .sort((a, b) => a.position - b.position || String(a.id).localeCompare(String(b.id)))
        .map(clone);
    },
  };
}

function question(overrides) {
  return {
    projectId: 'p1',
    hint: '',
    answerForm: 'buttons',
    answers: [],
    ...overrides,
  };
}

function sampleQuestions() {
  return [
    question({
      id: 'Q-02',
      position: 2,
      text: 'Какой стол?',
      hint: 'Выберите стол',
      answers: [
        { id: 'oak', label: 'Дуб', synonyms: 'дерево, oak', does: 'need', next: 'END' },
        { id: 'white', label: 'Белый', synonyms: '', does: 'need', next: 'END' },
      ],
    }),
    question({
      id: 'Q-01',
      position: 1,
      text: 'Для кого?',
      hint: '',
      answers: [
        { id: 'self', label: 'Для себя', synonyms: 'себе, myself', does: 'need', next: 'Q-02' },
        { id: 'family', label: 'Для семьи', synonyms: 'семья', does: 'need', next: 'Q-02' },
      ],
    }),
  ];
}

function setup(list = sampleQuestions(), products = new Map()) {
  const profiles = createMemoryProfiles();
  const questions = createMemoryQuestions(list);
  const service = createDialogService({
    profiles,
    questions,
    findProduct: async (projectId, productId) => products.get(`${projectId}::${productId}`) || null,
  });
  return { profiles, questions, service, products };
}

const ids = { userId: 'u1', projectId: 'p1' };

describe('dialog service', () => {
  it('starts at the first question by position and creates a profile', async () => {
    const { service, profiles } = setup();
    const turn = await service.start(ids);
    assert.equal(turn.done, false);
    assert.equal(turn.reply, 'Для кого?');
    assert.equal(turn.question.id, 'Q-01');
    assert.equal(turn.question.form, 'buttons');
    assert.deepEqual(turn.question.options, [
      { id: 'self', label: 'Для себя' },
      { id: 'family', label: 'Для семьи' },
    ]);
    const profile = await profiles.get('u1', 'p1');
    assert.equal(profile.currentQuestionId, 'Q-01');
    assert.equal(profile.done, false);
    assert.deepEqual(profile.answers, []);
  });

  it('returns the saved current question when a profile already exists', async () => {
    const { service, profiles } = setup();
    await profiles.save({
      userId: 'u1',
      projectId: 'p1',
      currentQuestionId: 'Q-02',
      answers: [{ questionId: 'Q-01', answerId: 'self', label: 'Для себя', at: 't' }],
      done: false,
      createdAt: 't',
      updatedAt: 't',
    });
    const turn = await service.start(ids);
    assert.equal(turn.question.id, 'Q-02');
    assert.equal(turn.reply, 'Выберите стол');
    assert.equal(turn.done, false);
  });

  it('returns done when the saved profile is finished', async () => {
    const { service, profiles } = setup();
    await profiles.save({
      userId: 'u1',
      projectId: 'p1',
      currentQuestionId: null,
      answers: [],
      done: true,
      createdAt: 't',
      updatedAt: 't',
    });
    assert.deepEqual(await service.start(ids), { reply: '', question: null, done: true });
  });

  it('returns an empty unfinished state when the project has no questions', async () => {
    const { service, profiles } = setup([]);
    assert.deepEqual(await service.start(ids), { reply: '', question: null, done: false });
    assert.equal(await profiles.get('u1', 'p1'), null);
  });

  it('accepts a form answer and returns the next question', async () => {
    const { service, profiles } = setup();
    await service.start(ids);
    const turn = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' },
    });
    assert.equal(turn.question.id, 'Q-02');
    assert.equal(turn.reply, 'Выберите стол');
    const profile = await profiles.get('u1', 'p1');
    assert.equal(profile.currentQuestionId, 'Q-02');
    assert.equal(profile.answers.length, 1);
    assert.equal(profile.answers[0].questionId, 'Q-01');
    assert.equal(profile.answers[0].answerId, 'self');
    assert.equal(profile.answers[0].label, 'Для себя');
    assert.equal(typeof profile.answers[0].at, 'string');
  });

  it('returns 409 with the current state when questionId does not match', async () => {
    const { service, profiles } = setup();
    await service.start(ids);
    await assert.rejects(
      () => service.answer({
        ...ids,
        body: { type: 'form', questionId: 'Q-02', form: 'buttons', value: 'oak' },
      }),
      (err) => {
        assert.equal(err instanceof DialogFault, true);
        assert.equal(err.status, 409);
        assert.equal(err.payload.question.id, 'Q-01');
        assert.equal(err.payload.done, false);
        return true;
      },
    );
    const profile = await profiles.get('u1', 'p1');
    assert.equal(profile.currentQuestionId, 'Q-01');
    assert.deepEqual(profile.answers, []);
  });

  it('returns 400 for an unknown answer id', async () => {
    const { service, profiles } = setup();
    await service.start(ids);
    await assert.rejects(
      () => service.answer({
        ...ids,
        body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'missing' },
      }),
      (err) => {
        assert.equal(err.status, 400);
        return true;
      },
    );
    const profile = await profiles.get('u1', 'p1');
    assert.deepEqual(profile.answers, []);
  });

  it('accepts a text answer that matches a label', async () => {
    const { service } = setup();
    await service.start(ids);
    const turn = await service.answer({
      ...ids,
      body: { type: 'text', text: '  Для себя  ' },
    });
    assert.equal(turn.question.id, 'Q-02');
  });

  it('accepts a text answer that matches a synonym', async () => {
    const { service } = setup();
    await service.start(ids);
    const turn = await service.answer({
      ...ids,
      body: { type: 'text', text: 'Myself' },
    });
    assert.equal(turn.question.id, 'Q-02');
  });

  it('keeps the same question when text matches nothing', async () => {
    const { service, profiles } = setup();
    await service.start(ids);
    const turn = await service.answer({
      ...ids,
      body: { type: 'text', text: 'абракадабра' },
    });
    assert.equal(turn.question.id, 'Q-01');
    assert.equal(turn.reply, 'Для кого?');
    const profile = await profiles.get('u1', 'p1');
    assert.deepEqual(profile.answers, []);
  });

  it('keeps the same question when text matches two answers', async () => {
    const { service, profiles } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: 'Цвет?',
        answers: [
          { id: 'a1', label: 'Светлый', synonyms: 'один', does: 'need', next: 'END' },
          { id: 'a2', label: 'Тёмный', synonyms: 'один', does: 'need', next: 'END' },
        ],
      }),
    ]);
    await service.start(ids);
    const turn = await service.answer({
      ...ids,
      body: { type: 'text', text: 'один' },
    });
    assert.equal(turn.question.id, 'Q-01');
    assert.equal(turn.reply, 'Цвет?');
    assert.deepEqual((await profiles.get('u1', 'p1')).answers, []);
  });

  it('finishes the dialog when next is END', async () => {
    const { service, profiles } = setup();
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' },
    });
    const turn = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-02', form: 'buttons', value: 'oak' },
    });
    assert.deepEqual(turn, { reply: '', question: null, done: true });
    const profile = await profiles.get('u1', 'p1');
    assert.equal(profile.done, true);
    assert.equal(profile.currentQuestionId, null);
  });

  it('treats a missing next question as the end of the dialog', async () => {
    const { service, profiles } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: 'Дальше?',
        answers: [
          { id: 'go', label: 'Да', synonyms: '', does: 'need', next: 'GONE' },
        ],
      }),
    ]);
    await service.start(ids);
    const turn = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'go' },
    });
    assert.deepEqual(turn, { reply: '', question: null, done: true });
    assert.equal((await profiles.get('u1', 'p1')).done, true);
  });

  it('continues from the saved question after a reopen', async () => {
    const { service } = setup();
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'family' },
    });
    const turn = await service.start(ids);
    assert.equal(turn.question.id, 'Q-02');
    assert.equal(turn.done, false);
  });

  it('restart deletes the profile and starts from the first question', async () => {
    const { service, profiles } = setup();
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' },
    });
    const turn = await service.restart(ids);
    assert.equal(turn.question.id, 'Q-01');
    const profile = await profiles.get('u1', 'p1');
    assert.equal(profile.currentQuestionId, 'Q-01');
    assert.deepEqual(profile.answers, []);
  });

  it('stores productId when a Set a model answer is chosen', async () => {
    const products = new Map([
      ['p1::desk-a', { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: 'm1' }],
    ]);
    const { service, profiles } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: 'Какой стол?',
        answers: [
          { id: 'straight', label: 'Прямой', synonyms: '', does: 'model', productId: 'desk-a', next: 'END' },
          { id: 'corner', label: 'Угловой', synonyms: '', does: 'need', productId: '', next: 'END' },
        ],
      }),
    ], products);
    const started = await service.start(ids);
    assert.deepEqual(started.question.options, [
      { id: 'straight', label: 'Прямой' },
      { id: 'corner', label: 'Угловой' },
    ]);
    assert.equal(Object.hasOwn(started.question.options[0], 'does'), false);
    assert.equal(Object.hasOwn(started.question.options[0], 'productId'), false);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'straight' },
    });
    const profile = await profiles.get('u1', 'p1');
    assert.equal(profile.answers[0].productId, 'desk-a');
  });

  it('keeps productId null and continues when the chosen product is gone', async () => {
    const { service, profiles } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: 'Какой стол?',
        answers: [
          { id: 'straight', label: 'Прямой', synonyms: '', does: 'model', productId: 'desk-a', next: 'END' },
        ],
      }),
    ]);
    await service.start(ids);
    const turn = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'straight' },
    });
    assert.deepEqual(turn, { reply: '', question: null, done: true });
    const profile = await profiles.get('u1', 'p1');
    assert.equal(profile.answers[0].productId, null);
    assert.equal(profile.done, true);
  });
});

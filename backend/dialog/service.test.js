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
  it('returns the question in the requested language', async () => {
    const { service } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: { en: 'Who is it for?', sr: 'Za koga je?', ru: 'Для кого?' },
        hint: { en: 'Pick one', sr: 'Izaberite', ru: 'Выберите' },
        answers: [
          { id: 'self', label: { en: 'Me', sr: 'Ja', ru: 'Я' }, synonyms: { en: 'myself', sr: 'sebe', ru: 'себе' }, does: 'need', next: 'END' },
          { id: 'family', label: { en: 'Us', sr: 'Mi', ru: 'Мы' }, synonyms: '', does: 'need', next: 'END' },
        ],
      }),
    ]);
    const turn = await service.start({ ...ids, lang: 'sr' });
    assert.equal(turn.reply, 'Izaberite');
    assert.equal(turn.question.text, 'Za koga je?');
    assert.deepEqual(turn.question.options, [
      { id: 'self', label: 'Ja' },
      { id: 'family', label: 'Mi' },
    ]);
    const answered = await service.answer({
      ...ids,
      lang: 'ru',
      body: { type: 'text', text: 'себе' },
    });
    assert.equal(answered.done, true);
  });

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
    assert.deepEqual(await service.start(ids), {
      reply: '',
      question: null,
      done: true,
      scene: { items: [] },
    });
  });

  it('returns an empty unfinished state when the project has no questions', async () => {
    const { service, profiles } = setup([]);
    assert.deepEqual(await service.start(ids), {
      reply: '',
      question: null,
      done: false,
      scene: { items: [] },
    });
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
        assert.equal(Object.hasOwn(err.payload, 'scene'), false);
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
    assert.deepEqual(turn, { reply: '', question: null, done: true, scene: { items: [] } });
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
    assert.deepEqual(turn, { reply: '', question: null, done: true, scene: { items: [] } });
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
    assert.deepEqual(turn, { reply: '', question: null, done: true, scene: { items: [] } });
    const profile = await profiles.get('u1', 'p1');
    assert.equal(profile.answers[0].productId, null);
    assert.equal(profile.done, true);
  });

  it('puts the chosen product into the scene after a Set a model answer', async () => {
    const products = new Map([
      ['p1::desk-a', { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: 'm1' }],
    ]);
    const { service } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: 'Какой стол?',
        answers: [
          { id: 'straight', label: 'Прямой', synonyms: '', does: 'model', productId: 'desk-a', next: 'END' },
        ],
      }),
    ], products);
    await service.start(ids);
    const turn = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'straight' },
    });
    assert.equal(turn.done, true);
    assert.deepEqual(turn.scene, {
      items: [{ key: 'Q-01', productId: 'desk-a', sku: 'DESK-A', name: 'Straight' }],
    });
  });

  it('replaces the scene item when the same question is answered again', async () => {
    const products = new Map([
      ['p1::desk-a', { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: 'm1' }],
      ['p1::desk-b', { id: 'desk-b', sku: 'DESK-B', name: 'Corner', modelId: 'm2' }],
    ]);
    const { service, profiles } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: 'Какой стол?',
        answers: [
          { id: 'straight', label: 'Прямой', synonyms: '', does: 'model', productId: 'desk-a', next: 'Q-01' },
          { id: 'corner', label: 'Угловой', synonyms: '', does: 'model', productId: 'desk-b', next: 'END' },
        ],
      }),
    ], products);
    await service.start(ids);
    const first = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'straight' },
    });
    assert.deepEqual(first.scene.items, [
      { key: 'Q-01', productId: 'desk-a', sku: 'DESK-A', name: 'Straight' },
    ]);
    const second = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'corner' },
    });
    assert.deepEqual(second.scene.items, [
      { key: 'Q-01', productId: 'desk-b', sku: 'DESK-B', name: 'Corner' },
    ]);
    assert.equal((await profiles.get('u1', 'p1')).answers.length, 2);
  });

  it('skips a missing product or a product without a model and continues the dialog', async () => {
    const products = new Map([
      ['p1::desk-a', { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: 'm1' }],
    ]);
    const { service, profiles } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: 'Какой стол?',
        answers: [
          { id: 'straight', label: 'Прямой', synonyms: '', does: 'model', productId: 'desk-a', next: 'Q-02' },
        ],
      }),
      question({
        id: 'Q-02',
        position: 2,
        text: 'Дальше?',
        answers: [
          { id: 'go', label: 'Да', synonyms: '', does: 'need', next: 'END' },
        ],
      }),
    ], products);
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'straight' },
    });
    products.delete('p1::desk-a');
    const afterDelete = await service.start(ids);
    assert.equal(afterDelete.question.id, 'Q-02');
    assert.deepEqual(afterDelete.scene, { items: [] });

    products.set('p1::desk-a', { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: null });
    const afterDetach = await service.start(ids);
    assert.equal(afterDetach.done, false);
    assert.deepEqual(afterDetach.scene, { items: [] });

    const continued = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-02', form: 'buttons', value: 'go' },
    });
    assert.equal(continued.done, true);
    assert.deepEqual(continued.scene, { items: [] });
    assert.equal((await profiles.get('u1', 'p1')).answers[0].productId, 'desk-a');
  });

  it('falls back to Russian, matches English labels and Serbian synonyms, and localizes the scene name', async () => {
    const products = new Map([
      ['p1::desk-a', {
        id: 'desk-a',
        sku: 'DESK-A',
        name: { ru: 'Прямой', en: 'Straight', sr: 'Pravi' },
        modelId: 'm1',
      }],
    ]);
    const { service } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: { ru: 'Какой стол?', en: '', sr: '' },
        hint: { ru: '', en: '', sr: '' },
        answers: [
          {
            id: 'straight',
            label: { ru: 'Прямой', en: 'straight', sr: '' },
            synonyms: { ru: '', en: '', sr: 'prav, ravan' },
            does: 'model',
            productId: 'desk-a',
            next: 'END',
          },
        ],
      }),
    ], products);

    const serbian = await service.start({ ...ids, lang: 'sr' });
    assert.equal(serbian.question.text, 'Какой стол?');
    assert.equal(serbian.question.options[0].label, 'Прямой');

    const english = await service.answer({
      ...ids,
      lang: 'en',
      body: { type: 'text', text: 'straight' },
    });
    assert.equal(english.done, true);
    assert.equal(english.scene.items[0].name, 'Straight');

    const again = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: { ru: 'Какой стол?', en: 'Which table?', sr: 'Koji sto?' },
        answers: [
          {
            id: 'straight',
            label: { ru: 'Прямой', en: 'Straight', sr: 'Pravi' },
            synonyms: { ru: 'прямой', en: 'straight', sr: 'prav, ravan' },
            does: 'need',
            next: 'END',
          },
        ],
      }),
    ]);
    await again.service.start({ ...ids, lang: 'sr' });
    const synonym = await again.service.answer({
      ...ids,
      lang: 'sr',
      body: { type: 'text', text: 'ravan' },
    });
    assert.equal(synonym.done, true);

    const fallback = await service.start({ ...ids, lang: 'de' });
    assert.equal(fallback.done, true);
  });

  it('returns an empty scene after restart', async () => {
    const products = new Map([
      ['p1::desk-a', { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: 'm1' }],
    ]);
    const { service } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: 'Какой стол?',
        answers: [
          { id: 'straight', label: 'Прямой', synonyms: '', does: 'model', productId: 'desk-a', next: 'END' },
        ],
      }),
    ], products);
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'straight' },
    });
    const turn = await service.restart(ids);
    assert.equal(turn.question.id, 'Q-01');
    assert.deepEqual(turn.scene, { items: [] });
  });

  it('includes the scene on a finished dialog turn', async () => {
    const products = new Map([
      ['p1::desk-a', { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: 'm1' }],
    ]);
    const { service } = setup([
      question({
        id: 'Q-01',
        position: 1,
        text: 'Какой стол?',
        answers: [
          { id: 'straight', label: 'Прямой', synonyms: '', does: 'model', productId: 'desk-a', next: 'END' },
        ],
      }),
    ], products);
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'straight' },
    });
    const turn = await service.start(ids);
    assert.equal(turn.done, true);
    assert.deepEqual(turn.scene, {
      items: [{ key: 'Q-01', productId: 'desk-a', sku: 'DESK-A', name: 'Straight' }],
    });
    const again = await service.answer({
      ...ids,
      body: { type: 'text', text: 'ещё' },
    });
    assert.equal(again.done, true);
    assert.deepEqual(again.scene.items, [
      { key: 'Q-01', productId: 'desk-a', sku: 'DESK-A', name: 'Straight' },
    ]);
  });
});

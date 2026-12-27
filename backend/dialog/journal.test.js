import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDialogService, DialogFault } from './service.js';
import { createJournalService } from '../admin/journal/service.js';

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

function createMemoryJournalStore() {
  const rows = [];
  return {
    rows,
    async findActive(projectId, userId) {
      const found = rows.find((row) => row.projectId === projectId && row.userId === userId && row.status === 'active');
      return found ? clone(found) : null;
    },
    async insert(conversation) {
      if (rows.some((row) => row.projectId === conversation.projectId && row.userId === conversation.userId && row.status === 'active')) {
        const error = new Error('duplicate');
        error.code = 11000;
        throw error;
      }
      const stored = clone(conversation);
      rows.push(stored);
      return clone(stored);
    },
    async replace(conversation) {
      const index = rows.findIndex((row) => row.id === conversation.id);
      rows[index] = clone(conversation);
      return clone(conversation);
    },
    async list() {
      return { conversations: rows.map(clone), hasMore: false };
    },
    async get(projectId, id) {
      const found = rows.find((row) => row.projectId === projectId && row.id === id);
      return found ? clone(found) : null;
    },
    async summary() {
      return {};
    },
    async removeProject() {},
  };
}

function sampleQuestions() {
  return [
    {
      projectId: 'p1',
      id: 'Q-01',
      position: 1,
      hint: '',
      text: 'Для кого?',
      answerForm: 'buttons',
      answers: [
        { id: 'self', label: 'Для себя', synonyms: 'себе', does: 'need', next: 'Q-02' },
        { id: 'family', label: 'Для семьи', synonyms: 'семья', does: 'need', next: 'Q-02' },
      ],
    },
    {
      projectId: 'p1',
      id: 'Q-02',
      position: 2,
      hint: 'Выберите стол',
      text: 'Какой стол?',
      answerForm: 'buttons',
      answers: [
        { id: 'oak', label: 'Дуб', synonyms: '', does: 'need', next: 'END' },
      ],
    },
  ];
}

function setup({ journal, store } = {}) {
  const profiles = createMemoryProfiles();
  const questions = createMemoryQuestions(sampleQuestions());
  const memory = store || createMemoryJournalStore();
  const serviceJournal = journal || createJournalService({ journal: memory });
  const service = createDialogService({
    profiles,
    questions,
    findProduct: async () => null,
    journal: serviceJournal,
  });
  return { profiles, service, store: memory, journal: serviceJournal };
}

const ids = { userId: 'u1', projectId: 'p1', login: 'client-one' };

describe('dialog journal recording', () => {
  it('opens a conversation when the first question is shown', async () => {
    const { service, store } = setup();
    await service.start(ids);
    assert.equal(store.rows.length, 1);
    assert.equal(store.rows[0].status, 'active');
    assert.equal(store.rows[0].login, 'client-one');
    assert.equal(store.rows[0].turns.length, 1);
    assert.equal(store.rows[0].turns[0].questionId, 'Q-01');
    assert.equal(store.rows[0].turns[0].input, null);
    assert.equal(store.rows[0].turns[0].reply, 'Для кого?');
    assert.equal(store.rows[0].turns[0].question, 'Для кого?');
  });

  it('does not add a turn when start is called again', async () => {
    const { service, store } = setup();
    await service.start(ids);
    await service.start(ids);
    assert.equal(store.rows.length, 1);
    assert.equal(store.rows[0].turns.length, 1);
  });

  it('records a button answer and the next question', async () => {
    const { service, store } = setup();
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' },
    });
    const turns = store.rows[0].turns;
    assert.equal(turns.length, 2);
    assert.equal(turns[0].input, 'button');
    assert.equal(turns[0].understood, true);
    assert.equal(turns[0].answerId, 'self');
    assert.equal(turns[0].answerLabel, 'Для себя');
    assert.equal(turns[1].questionId, 'Q-02');
    assert.equal(turns[1].input, null);
    assert.equal(turns[1].reply, 'Выберите стол');
  });

  it('records understood text exactly as the client sent it', async () => {
    const { service, store } = setup();
    await service.start(ids);
    const phrase = '  Для себя  ';
    await service.answer({
      ...ids,
      body: { type: 'text', text: phrase },
    });
    assert.equal(store.rows[0].turns[0].input, 'text');
    assert.equal(store.rows[0].turns[0].text, phrase);
    assert.equal(store.rows[0].turns[0].understood, true);
  });

  it('records unknown text and shows the same question again', async () => {
    const { service, store } = setup();
    await service.start(ids);
    const phrase = 'абракадабра';
    await service.answer({
      ...ids,
      body: { type: 'text', text: phrase },
    });
    const turns = store.rows[0].turns;
    assert.equal(turns.length, 2);
    assert.equal(turns[0].input, 'text');
    assert.equal(turns[0].text, phrase);
    assert.equal(turns[0].understood, false);
    assert.equal(turns[1].questionId, 'Q-01');
    assert.equal(turns[1].input, null);
  });

  it('marks the conversation finished when the dialog ends', async () => {
    const { service, store } = setup();
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' },
    });
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-02', form: 'buttons', value: 'oak' },
    });
    assert.equal(store.rows[0].status, 'finished');
    assert.equal(typeof store.rows[0].endedAt, 'string');
    assert.equal(store.rows[0].turns.length, 2);
    assert.equal(store.rows[0].turns[1].understood, true);
  });

  it('marks the active conversation restarted and opens a new one', async () => {
    const { service, store } = setup();
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'text', text: 'непонятно' },
    });
    await service.restart(ids);
    assert.equal(store.rows.length, 2);
    assert.equal(store.rows[0].status, 'restarted');
    assert.equal(store.rows[0].turns[0].text, 'непонятно');
    assert.equal(store.rows[1].status, 'active');
    assert.equal(store.rows[1].turns[0].questionId, 'Q-01');
  });

  it('writes nothing on 409 or 400', async () => {
    const { service, store } = setup();
    await service.start(ids);
    await assert.rejects(
      () => service.answer({
        ...ids,
        body: { type: 'form', questionId: 'Q-02', form: 'buttons', value: 'oak' },
      }),
      (err) => err instanceof DialogFault && err.status === 409,
    );
    await assert.rejects(
      () => service.answer({
        ...ids,
        body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'missing' },
      }),
      (err) => err instanceof DialogFault && err.status === 400,
    );
    assert.equal(store.rows[0].turns.length, 1);
    assert.equal(store.rows[0].turns[0].input, null);
  });

  it('opens a conversation when the client answers without a recorded start', async () => {
    const { service, store, profiles } = setup();
    await profiles.save({
      userId: 'u1',
      projectId: 'p1',
      currentQuestionId: 'Q-01',
      answers: [],
      done: false,
      createdAt: 't',
      updatedAt: 't',
    });
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'family' },
    });
    assert.equal(store.rows.length, 1);
    assert.equal(store.rows[0].turns[0].questionId, 'Q-01');
    assert.equal(store.rows[0].turns[0].answerId, 'family');
    assert.equal(store.rows[0].turns[1].questionId, 'Q-02');
  });

  it('writes nothing when start finds a finished dialog', async () => {
    const { service, store, profiles } = setup();
    await profiles.save({
      userId: 'u1',
      projectId: 'p1',
      currentQuestionId: null,
      answers: [],
      done: true,
      createdAt: 't',
      updatedAt: 't',
    });
    await service.start(ids);
    assert.equal(store.rows.length, 0);
  });

  it('keeps the client reply when journal recording fails', async () => {
    const journal = {
      async record() {
        throw new Error('journal down');
      },
    };
    const { service } = setup({ journal });
    const turn = await service.start(ids);
    assert.equal(turn.question.id, 'Q-01');
    const next = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' },
    });
    assert.equal(next.question.id, 'Q-02');
  });
});

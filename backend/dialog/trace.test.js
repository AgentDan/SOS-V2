import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDialogService } from './service.js';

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

function createMemoryTurns() {
  const rows = [];
  return {
    rows,
    async add(record) {
      const stored = { ...clone(record), id: `t${rows.length + 1}` };
      rows.push(stored);
      return stored;
    },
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
        { id: 'self', label: 'Для себя', synonyms: 'себе, myself', does: 'need', next: 'END' },
        { id: 'family', label: 'Для семьи', synonyms: 'семья', does: 'need', next: 'END' },
      ],
    },
  ];
}

function setup(turns = createMemoryTurns()) {
  const profiles = createMemoryProfiles();
  const questions = createMemoryQuestions(sampleQuestions());
  const service = createDialogService({
    profiles,
    questions,
    findProduct: async () => null,
    turns,
  });
  return { profiles, service, turns };
}

const ids = { userId: 'u1', projectId: 'p1' };

function stepIds(record) {
  return (record.steps || []).map((step) => step.id);
}

function stepFiles(record) {
  return (record.steps || []).map((step) => step.file);
}

describe('dialog turn traces', () => {
  it('records steps CL-1, DM-1, DM-2, SC-1, DM-5, DM-6 for a button answer', async () => {
    const { service, turns } = setup();
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' },
    });
    const answerTurn = turns.rows.find((row) => row.packetType === 'answer');
    assert.deepEqual(stepIds(answerTurn), ['CL-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6']);
    assert.deepEqual(stepFiles(answerTurn), [
      'backend/blocks/cl-1-entry/index.js',
      'backend/blocks/dm-1-receive/index.js',
      'backend/blocks/dm-2-remember/index.js',
      'backend/blocks/sc-1-scene/index.js',
      'backend/blocks/dm-5-next/index.js',
      'backend/blocks/dm-6-response/index.js',
    ]);
    assert.equal(answerTurn.questionId, 'Q-01');
  });

  it('records steps CL-1, AI-1, DM-1, DM-2, SC-1, DM-5, DM-6 for an exact phrase', async () => {
    const { service, turns } = setup();
    await service.start(ids);
    await service.answer({
      ...ids,
      body: { type: 'text', text: 'Для себя' },
    });
    const textTurn = turns.rows.find((row) => row.packetType === 'text');
    assert.deepEqual(stepIds(textTurn), ['CL-1', 'AI-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6']);
    assert.deepEqual(stepFiles(textTurn), [
      'backend/blocks/cl-1-entry/index.js',
      'backend/blocks/ai-1-dictionary/index.js',
      'backend/blocks/dm-1-receive/index.js',
      'backend/blocks/dm-2-remember/index.js',
      'backend/blocks/sc-1-scene/index.js',
      'backend/blocks/dm-5-next/index.js',
      'backend/blocks/dm-6-response/index.js',
    ]);
  });

  it('records steps CL-1 and AI-1 when a phrase matches nothing and leaves the profile unchanged', async () => {
    const { service, profiles, turns } = setup();
    await service.start(ids);
    const before = await profiles.get('u1', 'p1');
    const turn = await service.answer({
      ...ids,
      body: { type: 'text', text: 'абракадабра' },
    });
    assert.equal(turn.question.id, 'Q-01');
    const after = await profiles.get('u1', 'p1');
    assert.deepEqual(after.answers, before.answers);
    assert.equal(after.currentQuestionId, before.currentQuestionId);
    const textTurn = turns.rows.find((row) => row.packetType === 'text');
    assert.deepEqual(stepIds(textTurn), ['CL-1', 'AI-1']);
    assert.deepEqual(stepFiles(textTurn), [
      'backend/blocks/cl-1-entry/index.js',
      'backend/blocks/ai-1-dictionary/index.js',
    ]);
    assert.equal(textTurn.questionId, 'Q-01');
  });

  it('records steps CL-1, SC-1, DM-5, DM-6 when the chat opens', async () => {
    const { service, turns } = setup();
    await service.start(ids);
    assert.equal(turns.rows.length, 1);
    assert.equal(turns.rows[0].packetType, 'open');
    assert.equal(turns.rows[0].questionId, null);
    assert.deepEqual(stepIds(turns.rows[0]), ['CL-1', 'SC-1', 'DM-5', 'DM-6']);
    assert.deepEqual(stepFiles(turns.rows[0]), [
      'backend/blocks/cl-1-entry/index.js',
      'backend/blocks/sc-1-scene/index.js',
      'backend/blocks/dm-5-next/index.js',
      'backend/blocks/dm-6-response/index.js',
    ]);
  });

  it('still completes the client turn when saving the trace fails', async () => {
    const turns = {
      async add() {
        throw new Error('store down');
      },
    };
    const { service, profiles } = setup(turns);
    await service.start(ids);
    const turn = await service.answer({
      ...ids,
      body: { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'self' },
    });
    assert.equal(turn.done, true);
    const profile = await profiles.get('u1', 'p1');
    assert.equal(profile.answers.length, 1);
    assert.equal(profile.done, true);
  });
});

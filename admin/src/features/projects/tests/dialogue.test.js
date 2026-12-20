import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  answerFormId,
  answerFormLabel,
  cardErrors,
  comesFrom,
  createQuestionError,
  filterQuestions,
  goesTo,
  hasCheckWarning,
  importanceId,
  importanceLabel,
  nextAnswerId,
  phaseId,
  phaseLabel,
  questionChecks,
} from '../model/dialogue.js';

const questions = [
  {
    id: 'Q-01',
    position: 1,
    text: 'Who is it for?',
    phase: 'situation',
    answers: [
      { id: 'a1', label: 'Me', synonyms: '', does: 'need', next: 'Q-02' },
      { id: 'a2', label: 'Us', synonyms: '', does: 'need', next: 'Q-02' },
    ],
    rejectNext: 'END',
  },
  {
    id: 'Q-02',
    position: 2,
    text: 'How many monitors?',
    phase: 'needs',
    answers: [
      { id: 'a1', label: 'One', synonyms: '', does: 'need', next: 'SHOW' },
      { id: 'a2', label: 'Two', synonyms: '', does: 'need', next: 'Q-02' },
    ],
    rejectNext: 'Q-01',
  },
  {
    id: 'SHOW',
    position: 3,
    text: 'Is everything right?',
    phase: 'confirmation',
    answers: [
      { id: 'a1', label: 'Yes', synonyms: '', does: 'need', next: 'END' },
      { id: 'a2', label: 'No', synonyms: '', does: 'need', next: 'Q-02' },
    ],
    rejectNext: 'END',
  },
  {
    id: 'Q-09',
    position: 4,
    text: 'Unused extra',
    phase: 'needs',
    answers: [{ id: 'a1', label: 'Only', synonyms: '', does: 'need', next: '' }],
    rejectNext: 'END',
  },
];

describe('dialogue labels', () => {
  it('maps codes and captions both ways', () => {
    assert.equal(phaseLabel('situation'), 'Situation');
    assert.equal(phaseId('Needs'), 'needs');
    assert.equal(importanceLabel('high'), 'High');
    assert.equal(importanceId('Low'), 'low');
    assert.equal(answerFormLabel('catalog'), 'Catalog');
    assert.equal(answerFormId('Buttons'), 'buttons');
  });
});

describe('dialogue checks', () => {
  it('marks reachability, a path to END, two answers and a missing next step', () => {
    const start = questionChecks(questions[0], questions);
    assert.equal(start.find((check) => check.id === 'reachable').status, 'ok');
    assert.equal(start.find((check) => check.id === 'path-end').status, 'ok');
    assert.equal(start.find((check) => check.id === 'two-answers').status, 'ok');

    const isolated = questionChecks(questions[3], questions);
    assert.equal(isolated.find((check) => check.id === 'reachable').label, 'Reachable from Q-01');
    assert.equal(isolated.find((check) => check.id === 'reachable').status, 'warning');
    assert.equal(isolated.find((check) => check.id === 'two-answers').status, 'warning');
    assert.equal(isolated.find((check) => check.id === 'next-step').status, 'warning');
  });

  it('does not hang on a cycle and still finds END', () => {
    const loop = questionChecks(questions[1], questions);
    assert.equal(loop.find((check) => check.id === 'path-end').status, 'ok');
    const trapped = [
      {
        id: 'Q-01',
        position: 1,
        text: 'Loop',
        phase: 'situation',
        answers: [
          { id: 'a1', label: 'A', next: 'Q-02' },
          { id: 'a2', label: 'B', next: 'Q-02' },
        ],
        rejectNext: 'Q-02',
      },
      {
        id: 'Q-02',
        position: 2,
        text: 'Back',
        phase: 'needs',
        answers: [
          { id: 'a1', label: 'A', next: 'Q-01' },
          { id: 'a2', label: 'B', next: 'Q-01' },
        ],
        rejectNext: 'Q-01',
      },
    ];
    const stuck = questionChecks(trapped[0], trapped);
    assert.equal(stuck.find((check) => check.id === 'path-end').status, 'warning');
  });
});

describe('dialogue relations and filter', () => {
  it('lists comes from and goes to without END', () => {
    assert.deepEqual(comesFrom('Q-02', questions), ['Q-01', 'Q-02', 'SHOW']);
    assert.deepEqual(goesTo(questions[1]), ['SHOW', 'Q-02', 'Q-01']);
  });

  it('filters by code, text and phase', () => {
    assert.deepEqual(filterQuestions(questions, { query: 'q-02' }).map((item) => item.id), ['Q-02']);
    assert.deepEqual(filterQuestions(questions, { query: 'monitors' }).map((item) => item.id), ['Q-02']);
    assert.deepEqual(
      filterQuestions(questions, { phase: 'needs' }).map((item) => item.id),
      ['Q-02', 'Q-09'],
    );
    assert.deepEqual(filterQuestions(questions, { query: 'zzz' }), []);
  });

  it('builds the next answer id from the current maximum', () => {
    assert.equal(nextAnswerId([]), 'a1');
    assert.equal(nextAnswerId([{ id: 'a1' }, { id: 'a3' }]), 'a4');
  });

  it('uses the same create and card rules as the stored fields', () => {
    assert.equal(createQuestionError({ id: 'q-01', text: 'Hi', phase: 'situation' }).id.includes('A-Z'), true);
    assert.equal(cardErrors({ ...questions[0], answers: questions[0].answers }, questions).text, undefined);
    const bad = cardErrors({
      ...questions[0],
      answers: [{ id: 'a1', label: '', synonyms: '', does: 'need', next: 'MISSING' }],
    }, questions);
    assert.equal(bad['answers.0.label'], 'Answer label is required');
    assert.equal(bad['answers.0.next'], 'Next step must be END or an existing question in this project');
  });

  it('requires a product when the answer sets a model', () => {
    const missing = cardErrors({
      ...questions[0],
      hint: '',
      why: '',
      importance: 'medium',
      answerForm: 'buttons',
      freeText: false,
      helpButton: false,
      answers: [{ id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId: '', next: 'Q-02' }],
    }, questions);
    assert.equal(missing['answers.0.productId'], 'Choose a product for this answer');
    const chosen = cardErrors({
      ...questions[0],
      hint: '',
      why: '',
      importance: 'medium',
      answerForm: 'buttons',
      freeText: false,
      helpButton: false,
      answers: [{ id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId: 'desk-a', next: 'Q-02' }],
    }, questions);
    assert.equal(chosen['answers.0.productId'], undefined);
  });
});

describe('dialogue model checks', () => {
  const modelQuestion = {
    id: 'Q-01',
    position: 1,
    text: 'Which table?',
    phase: 'situation',
    answers: [
      { id: 'a1', label: 'Straight', synonyms: '', does: 'model', productId: 'desk-a', next: 'END' },
      { id: 'a2', label: 'Corner', synonyms: '', does: 'need', productId: '', next: 'END' },
    ],
    rejectNext: 'END',
  };

  it('warns when a chosen product is missing or has no 3D model', () => {
    const withModel = questionChecks(modelQuestion, [modelQuestion], [
      { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: 'm1' },
    ]);
    assert.equal(withModel.find((check) => check.id === 'models').status, 'ok');

    const missing = questionChecks(modelQuestion, [modelQuestion], []);
    assert.equal(missing.find((check) => check.id === 'models').label, 'Chosen products exist and have a 3D model');
    assert.equal(missing.find((check) => check.id === 'models').status, 'warning');
    assert.equal(hasCheckWarning(modelQuestion, [modelQuestion], []), true);
    assert.equal(hasCheckWarning(modelQuestion, [modelQuestion], [
      { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: 'm1' },
    ]), false);

    const bare = questionChecks(modelQuestion, [modelQuestion], [
      { id: 'desk-a', sku: 'DESK-A', name: 'Straight', modelId: null },
    ]);
    assert.equal(bare.find((check) => check.id === 'models').status, 'warning');
  });

  it('skips the products check while the product list is not loaded', () => {
    const pending = questionChecks(modelQuestion, [modelQuestion]);
    assert.equal(pending.find((check) => check.id === 'models'), undefined);
    const needOnly = questionChecks(questions[0], questions, []);
    assert.equal(needOnly.find((check) => check.id === 'models'), undefined);
  });
});

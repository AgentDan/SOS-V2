import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { defaultProjectTab, ProjectTabs } from '../components/ProjectTabs.jsx';
import {
  answerTurns,
  answersProgress,
  canStepBack,
  clientActionText,
  defaultHubClientId,
  dialogStatusLabel,
  filterHubQuestions,
  highlightForTurn,
  mergeNewTurns,
  neighborQuestionId,
  nextSelectedTurnId,
  hubPick,
  systemReplyText,
  turnAnswerText,
  turnQuestionId,
  turnQuestionText,
  turnsForQuestion,
  visibleTurns,
  currentDialogTurns,
} from '../model/hub.js';
import { HUB_BLOCKS, stepPhrase } from '../blocks/index.js';

const questions = [
  {
    id: 'Q-01',
    text: { ru: 'Для кого?', en: 'Who is it for?', sr: '' },
    answers: [
      { id: 'self', label: { ru: 'Для себя', en: 'For myself', sr: '' } },
    ],
  },
];

describe('hub model', () => {
  it('highlights known blocks from a turn and marks a failed step', () => {
    const highlight = highlightForTurn({
      steps: [
        { id: 'CL-1' },
        { id: 'AI-1', error: 'step failed' },
        { id: 'DM-1' },
      ],
    });
    assert.deepEqual([...highlight.involved].sort(), ['AI-1', 'CL-1', 'DM-1']);
    assert.deepEqual([...highlight.failed], ['AI-1']);
  });

  it('does not highlight old numeric step ids', () => {
    const highlight = highlightForTurn({
      steps: [{ id: '1' }, { id: '5' }, { id: '13' }],
    });
    assert.equal(highlight.involved.size, 0);
    assert.equal(highlight.failed.size, 0);
  });

  it('merges incoming turns above loaded ones without duplicates', () => {
    const merged = mergeNewTurns(
      [
        { id: 'b', packetType: 'answer' },
        { id: 'a', packetType: 'open' },
      ],
      {
        turns: [
          { id: 'c', packetType: 'text' },
          { id: 'b', packetType: 'answer' },
        ],
      },
    );
    assert.deepEqual(merged.map((item) => item.id), ['c', 'b', 'a']);
  });

  it('moves the selection only when the newest turn was selected', () => {
    const turns = [{ id: 'c' }, { id: 'b' }, { id: 'a' }];
    assert.equal(nextSelectedTurnId({ turns, selectedId: 'b', watchingNewest: true }), 'c');
    assert.equal(nextSelectedTurnId({ turns, selectedId: 'b', watchingNewest: false }), 'b');
  });

  it('turns a client answer into question and option texts, and keeps a deleted question id', () => {
    const answered = {
      packetType: 'answer',
      lang: 'ru',
      steps: [{
        id: 'CL-1',
        input: { type: 'answer', payload: { questionId: 'Q-01', value: 'self' } },
      }],
    };
    assert.equal(clientActionText(answered, questions), 'Для кого?: Для себя');

    const typed = {
      packetType: 'text',
      lang: 'ru',
      steps: [{
        id: 'CL-1',
        input: { type: 'text', payload: { text: 'Для себя' } },
      }],
    };
    assert.equal(clientActionText(typed, questions), 'Для себя');

    const missing = {
      packetType: 'answer',
      lang: 'ru',
      steps: [{
        id: 'CL-1',
        input: { type: 'answer', payload: { questionId: 'Q-99', value: 'gone' } },
      }],
    };
    assert.equal(clientActionText(missing, questions), 'Q-99: gone');
  });

  it('reads the system reply from the last stored client output', () => {
    const turn = {
      lang: 'ru',
      steps: [
        { id: 'CL-1', output: { type: 'open' } },
        {
          id: 'DM-6',
          output: {
            reply: 'Для кого?',
            question: { id: 'Q-01', text: 'Для кого?' },
          },
        },
      ],
    };
    assert.equal(systemReplyText(turn, questions), 'Для кого?\nДля кого?');
  });

  it('reads questionnaire texts in Russian, then English', () => {
    assert.equal(hubPick({ ru: 'Для себя', en: 'For myself', sr: 'Za sebe' }), 'Для себя');
    assert.equal(hubPick({ ru: '', en: 'For myself', sr: 'Za sebe' }), 'For myself');
    assert.equal(hubPick({ ru: '', en: '', sr: 'Za sebe' }), '');
  });

  it('hides open turns unless they are shown, and keeps a summary row from ids', () => {
    const turns = [
      { id: 'c', packetType: 'text', summary: { questionId: 'Q-01', answerId: null, text: 'играю', understood: false } },
      { id: 'b', packetType: 'open', summary: { questionId: null, answerId: null, text: null, understood: null } },
      { id: 'a', packetType: 'answer', summary: { questionId: 'Q-01', answerId: 'self', text: null, understood: true } },
    ];
    assert.deepEqual(visibleTurns(turns, false).map((item) => item.id), ['c', 'a']);
    assert.deepEqual(visibleTurns(turns, true).map((item) => item.id), ['c', 'b', 'a']);
    assert.equal(turnQuestionText(turns[2], questions), 'Для кого?');
    assert.equal(turnAnswerText(turns[2], questions), 'Для себя');
    assert.equal(turnAnswerText(turns[0], questions), '«играю»');
    assert.equal(dialogStatusLabel('in-progress'), 'Идёт');
  });

  it('lists questionnaire questions, finds a client turn by question, and reads a stored question id', () => {
    const catalog = [
      { id: 'Q-01', phase: 'situation', text: { ru: 'Для кого?', en: 'Who is it for?', sr: '' } },
      { id: 'Q-02', phase: 'needs', text: { ru: '', en: 'How many monitors?', sr: '' } },
    ];
    assert.deepEqual(filterHubQuestions(catalog, 'монитор').map((item) => item.id), []);
    assert.deepEqual(filterHubQuestions(catalog, 'How many').map((item) => item.id), ['Q-02']);
    assert.equal(neighborQuestionId(catalog, 'Q-01', 1), 'Q-02');
    assert.equal(neighborQuestionId(catalog, 'Q-01', -1), 'Q-01');
    assert.deepEqual(answersProgress({ steps: [{ questionId: 'Q-01' }] }, catalog), { answered: 1, total: 2 });

    const turns = [
      { id: 'open', packetType: 'open', userId: 'c1' },
      { id: 'new', packetType: 'text', userId: 'c1', questionId: 'Q-02', summary: { questionId: 'Q-02', text: 'два', understood: false } },
      { id: 'old', packetType: 'answer', userId: 'c1', summary: { questionId: 'Q-01', answerId: 'self' } },
      { id: 'other', packetType: 'answer', userId: 'c2', summary: { questionId: 'Q-01', answerId: 'self' } },
    ];
    assert.deepEqual(answerTurns(turns).map((item) => item.id), ['new', 'old', 'other']);
    assert.equal(defaultHubClientId(turns, [], 'p1'), 'c1');
    assert.equal(turnQuestionId(turns[1]), 'Q-02');
    assert.deepEqual(turnsForQuestion(turns, 'c1', 'Q-02').map((item) => item.id), ['new']);
    assert.deepEqual(turnsForQuestion(turns, 'c1', 'Q-01').map((item) => item.id), ['old']);
  });

  it('keeps only turns from the current dialog start', () => {
    const turns = [
      { id: 'later', at: '2026-12-20T12:00:00.000Z' },
      { id: 'earlier', at: '2026-12-20T10:00:00.000Z' },
    ];
    assert.deepEqual(currentDialogTurns(turns, null), []);
    assert.deepEqual(currentDialogTurns(turns, { status: 'in-progress' }), []);
    assert.deepEqual(
      currentDialogTurns(turns, { startedAt: '2026-12-20T11:00:00.000Z' }).map((item) => item.id),
      ['later'],
    );
    assert.deepEqual(
      currentDialogTurns(turns, { startedAt: '2026-12-20T09:00:00.000Z' }).map((item) => item.id),
      ['later', 'earlier'],
    );
  });

  it('hides undone turns from the current dialog and from the answer list', () => {
    const turns = [
      { id: 'new', at: '2026-12-20T12:00:00.000Z', packetType: 'answer', undone: false },
      { id: 'gone', at: '2026-12-20T11:30:00.000Z', packetType: 'answer', undone: true },
      { id: 'open', at: '2026-12-20T11:00:00.000Z', packetType: 'open' },
    ];
    assert.deepEqual(
      currentDialogTurns(turns, { startedAt: '2026-12-20T10:00:00.000Z' }).map((item) => item.id),
      ['new', 'open'],
    );
    assert.deepEqual(visibleTurns(turns, false).map((item) => item.id), ['new']);
    assert.deepEqual(visibleTurns(turns, true).map((item) => item.id), ['new', 'open']);
    assert.deepEqual(answerTurns(turns).map((item) => item.id), ['new']);
  });

  it('allows Step back only for a test client with at least one answer', () => {
    assert.equal(canStepBack({ test: true, deleted: false, dialog: { answeredCount: 1, steps: [{}] } }), true);
    assert.equal(canStepBack({ test: true, deleted: false, dialog: { answeredCount: 0, steps: [] } }), false);
    assert.equal(canStepBack({ test: false, deleted: false, dialog: { answeredCount: 2, steps: [{}, {}] } }), false);
    assert.equal(canStepBack({ test: true, deleted: true, dialog: { answeredCount: 1, steps: [{}] } }), false);
  });

  it('builds block phrases from In and Out, and falls back to the block name', () => {
    const turn = {
      packetType: 'answer',
      steps: [
        {
          id: 'CL-1',
          block: 'Entry',
          input: { type: 'answer', payload: { questionId: 'Q-01', value: 'self' } },
        },
      ],
    };
    assert.equal(
      stepPhrase(turn.steps[0], { questions, turn }).text,
      'Клиент нажал кнопку «Для себя»',
    );
    assert.equal(
      stepPhrase({
        id: 'AI-1',
        block: 'AI layer 1 (code)',
        output: { matches: [] },
      }, { questions, turn }).text,
      'совпадения нет',
    );
    assert.equal(
      stepPhrase({
        id: 'DM-1',
        block: 'Receive · Understand',
        output: { answerId: 'self' },
      }, { questions, turn }).text,
      'Ответ понят: «Для себя»',
    );
    assert.equal(
      stepPhrase({
        id: 'DM-2',
        block: 'Remember',
        output: { remembered: { questionId: 'Q-01', answerId: 'self' } },
      }, { questions, turn }).text,
      'Записан ответ клиента',
    );
    assert.equal(
      stepPhrase({
        id: 'SC-1',
        block: 'Scene',
        output: { scene: { items: [] } },
      }, { questions, turn }).text,
      'На сцене пусто',
    );
    assert.equal(
      stepPhrase({
        id: 'DM-5',
        block: 'Next step',
        output: { done: true, currentQuestionId: null },
      }, { questions, turn }).text,
      'Вопросы закончились',
    );
    assert.equal(
      stepPhrase({
        id: 'DM-6',
        block: 'Response',
        output: { question: { id: 'Q-01' }, done: false },
      }, { questions, turn }).text,
      'Клиенту отправлен вопрос',
    );
    assert.equal(
      stepPhrase({
        id: 'CL-1',
        block: 'Entry',
        input: { type: 'open', payload: {} },
      }, { questions, turn }).text,
      'Клиент открыл чат',
    );
    assert.equal(
      stepPhrase({
        id: 'NP-1',
        block: 'Needs Picture',
        output: {},
      }, { questions, turn }).text,
      'Needs Picture',
    );
    const failed = stepPhrase({
      id: 'DM-1',
      block: 'Receive · Understand',
      error: 'step failed',
    }, { questions, turn });
    assert.equal(failed.failed, true);
    assert.equal(failed.text, 'step failed');
  });

  it('keeps fourteen blocks with the catalog codes', () => {
    assert.equal(HUB_BLOCKS.length, 14);
    assert.deepEqual(HUB_BLOCKS.map((item) => item.code), [
      'CL-1', 'AI-1', 'AI-2', 'AI-3', 'DM-1', 'DM-2', 'NP-1', 'DM-3', 'ST-1', 'ST-2', 'DM-4', 'SC-1', 'DM-5', 'DM-6',
    ]);
  });
});

describe('hub tab', () => {
  it('shows Hub only when the tab is allowed', () => {
    const hidden = renderToStaticMarkup(createElement(ProjectTabs, {
      mainTab: 'catalog',
      onSelect() {},
      showHub: false,
    }));
    const shown = renderToStaticMarkup(createElement(ProjectTabs, {
      mainTab: 'hub',
      onSelect() {},
      showHub: true,
    }));
    assert.equal(hidden.includes('Hub'), false);
    assert.equal(hidden.includes('Data'), false);
    assert.equal(hidden.includes('Turns'), false);
    assert.equal(shown.includes('Hub'), true);
    assert.equal(shown.includes('Data'), true);
    assert.ok(shown.indexOf('Hub') < shown.indexOf('Catalog'));
    assert.ok(shown.indexOf('Catalog') < shown.indexOf('Dialogue'));
    assert.ok(shown.indexOf('Dialogue') < shown.indexOf('Placement'));
    assert.ok(shown.indexOf('Placement') < shown.indexOf('Journal'));
    assert.ok(shown.indexOf('Journal') < shown.indexOf('Data'));
    assert.equal(shown.includes('01'), true);
    assert.equal(hidden.includes('01'), true);
    assert.equal(hidden.includes('Catalog'), true);
  });

  it('opens Hub first for Dev and Catalog first for Admin', () => {
    assert.equal(defaultProjectTab('dev'), 'hub');
    assert.equal(defaultProjectTab('admin'), 'catalog');
  });
});

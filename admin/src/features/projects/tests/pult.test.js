import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectTabs } from '../components/ProjectTabs.jsx';
import {
  answerTurns,
  answersProgress,
  clientActionText,
  defaultPultClientId,
  dialogStatusLabel,
  filterPultQuestions,
  highlightForTurn,
  mergeNewTurns,
  neighborQuestionId,
  nextSelectedTurnId,
  pultPick,
  systemReplyText,
  turnAnswerText,
  turnQuestionId,
  turnQuestionText,
  turnsForQuestion,
  visibleTurns,
} from '../model/pult.js';
import { stepPhrase } from '../model/pultPhrases.js';
import { PULT_BLOCKS } from '../model/pultBlocks.js';

const questions = [
  {
    id: 'Q-01',
    text: { ru: 'Для кого?', en: 'Who is it for?', sr: '' },
    answers: [
      { id: 'self', label: { ru: 'Для себя', en: 'For myself', sr: '' } },
    ],
  },
];

describe('pult model', () => {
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
    assert.equal(pultPick({ ru: 'Для себя', en: 'For myself', sr: 'Za sebe' }), 'Для себя');
    assert.equal(pultPick({ ru: '', en: 'For myself', sr: 'Za sebe' }), 'For myself');
    assert.equal(pultPick({ ru: '', en: '', sr: 'Za sebe' }), '');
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
    assert.deepEqual(filterPultQuestions(catalog, 'монитор').map((item) => item.id), []);
    assert.deepEqual(filterPultQuestions(catalog, 'How many').map((item) => item.id), ['Q-02']);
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
    assert.equal(defaultPultClientId(turns, [], 'p1'), 'c1');
    assert.equal(turnQuestionId(turns[1]), 'Q-02');
    assert.deepEqual(turnsForQuestion(turns, 'c1', 'Q-02').map((item) => item.id), ['new']);
    assert.deepEqual(turnsForQuestion(turns, 'c1', 'Q-01').map((item) => item.id), ['old']);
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
    assert.equal(PULT_BLOCKS.length, 14);
    assert.deepEqual(PULT_BLOCKS.map((item) => item.code), [
      'CL-1', 'AI-1', 'AI-2', 'AI-3', 'DM-1', 'DM-2', 'NP-1', 'DM-3', 'ST-1', 'ST-2', 'DM-4', 'SC-1', 'DM-5', 'DM-6',
    ]);
  });
});

describe('pult tab', () => {
  it('shows Pult only when the tab is allowed', () => {
    const hidden = renderToStaticMarkup(createElement(ProjectTabs, {
      mainTab: 'catalog',
      onSelect() {},
      showPult: false,
    }));
    const shown = renderToStaticMarkup(createElement(ProjectTabs, {
      mainTab: 'pult',
      onSelect() {},
      showPult: true,
    }));
    assert.equal(hidden.includes('Pult'), false);
    assert.equal(hidden.includes('Turns'), false);
    assert.equal(shown.includes('Pult'), true);
  });
});

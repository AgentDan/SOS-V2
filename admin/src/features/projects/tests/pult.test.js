import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectTabs } from '../components/ProjectTabs.jsx';
import {
  clientActionText,
  highlightForTurn,
  mergeNewTurns,
  nextSelectedTurnId,
  systemReplyText,
} from '../model/pult.js';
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

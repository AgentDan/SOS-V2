import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardDiagram } from '../../components/BoardDiagram.jsx';
import { PULT_BLOCKS } from '../index.js';
import {
  BOARD_COLS,
  BOARD_HEIGHT,
  BOARD_NODE_H,
  BOARD_NODE_W,
  BOARD_ROWS,
  BOARD_WIDTH,
  allBoardBoxes,
  buildBoardDiagram,
  isTemporaryBoardPair,
  polylineHitsNodes,
  routeBoardPair,
  turnBoardCodes,
  turnBoardPairs,
} from './board.js';

const questions = [
  {
    id: 'Q-01',
    text: { ru: 'Для кого?', en: 'Who is it for?', sr: '' },
    answers: [
      { id: 'self', label: { ru: 'Для себя', en: 'For myself', sr: '' } },
      { id: 'two', label: { ru: 'Два', en: 'Two', sr: '' } },
    ],
  },
];

const answerTurn = {
  id: 't-answer',
  packetType: 'answer',
  questionId: 'Q-01',
  steps: [
    { id: 'CL-1', input: { type: 'answer', payload: { questionId: 'Q-01', value: 'two' } }, output: { type: 'answer' } },
    { id: 'DM-1', input: { type: 'answer' }, output: { answerId: 'two' } },
    { id: 'DM-2', input: { answerId: 'two' }, output: { remembered: { answerId: 'two' } } },
    { id: 'SC-1', input: { remembered: { answerId: 'two' } }, output: { scene: { items: [] } } },
    { id: 'DM-5', input: { scene: { items: [] } }, output: { currentQuestionId: 'Q-02' } },
    { id: 'DM-6', input: { currentQuestionId: 'Q-02' }, output: { question: { id: 'Q-02' } } },
  ],
};

const textTurn = {
  id: 't-text',
  packetType: 'text',
  questionId: 'Q-01',
  steps: [
    { id: 'CL-1', input: { type: 'text', payload: { text: 'Для себя' } } },
    { id: 'AI-1', output: { matches: ['self'] } },
    { id: 'DM-1', output: { answerId: 'self' } },
    { id: 'DM-2', output: { remembered: { answerId: 'self' } } },
    { id: 'SC-1', output: { scene: { items: [] } } },
    { id: 'DM-5', output: { currentQuestionId: 'Q-02' } },
    { id: 'DM-6', output: { question: { id: 'Q-02' } } },
  ],
};

const openTurn = {
  id: 't-open',
  packetType: 'open',
  steps: [
    { id: 'CL-1', input: { type: 'open', payload: {} } },
    { id: 'SC-1', output: { scene: { items: [] } } },
    { id: 'DM-5', output: { currentQuestionId: 'Q-01' } },
    { id: 'DM-6', output: { question: { id: 'Q-01' } } },
  ],
};

function diagramFor(turn) {
  return buildBoardDiagram({ blocks: PULT_BLOCKS, turn, questions });
}

function assertClear(diagram) {
  const boxes = allBoardBoxes();
  for (const line of [...diagram.main, ...diagram.path]) {
    assert.equal(line.points.length >= 2, true, `${line.id} has no points`);
    assert.equal(
      polylineHitsNodes(line.points, boxes, [line.from, line.to]),
      false,
      `${line.id} hits a node`,
    );
    for (let i = 1; i < line.points.length; i += 1) {
      const a = line.points[i - 1];
      const b = line.points[i];
      assert.equal(a.x === b.x || a.y === b.y, true, `${line.id} is not orthogonal`);
    }
  }
}

describe('board path', () => {
  it('reads the step order of a button answer, a text answer and an open chat', () => {
    assert.deepEqual(turnBoardCodes(answerTurn), ['CL-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6']);
    assert.deepEqual(
      turnBoardPairs(answerTurn).map((pair) => `${pair.from}>${pair.to}`),
      ['CL-1>DM-1', 'DM-1>DM-2', 'DM-2>SC-1', 'SC-1>DM-5', 'DM-5>DM-6'],
    );
    assert.deepEqual(turnBoardCodes(textTurn), ['CL-1', 'AI-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6']);
    assert.deepEqual(turnBoardCodes(openTurn), ['CL-1', 'SC-1', 'DM-5', 'DM-6']);
    assert.equal(isTemporaryBoardPair('DM-2', 'SC-1'), true);
    assert.equal(isTemporaryBoardPair('SC-1', 'DM-5'), true);
    assert.equal(isTemporaryBoardPair('CL-1', 'SC-1'), true);
    assert.equal(isTemporaryBoardPair('CL-1', 'DM-1'), false);
    assert.equal(isTemporaryBoardPair('CL-1', 'AI-1'), false);
  });
});

describe('board layout and routes', () => {
  it('places fourteen nodes on the given columns and rows', () => {
    const diagram = diagramFor(null);
    assert.equal(diagram.width, BOARD_WIDTH);
    assert.equal(diagram.height, BOARD_HEIGHT);
    assert.equal(diagram.nodes.length, 14);
    assert.equal(diagram.nodes[0].x, BOARD_COLS[0]);
    assert.equal(diagram.nodes[0].y, BOARD_ROWS[0]);
    assert.equal(diagram.nodes[0].w, BOARD_NODE_W);
    assert.equal(diagram.nodes[0].h, BOARD_NODE_H);
    assert.equal(diagram.nodes.find((node) => node.code === 'DM-4').x, BOARD_COLS[1]);
    assert.equal(diagram.nodes.find((node) => node.code === 'DM-4').y, BOARD_ROWS[3]);
    assert.equal(diagram.nodes.find((node) => node.code === 'DM-6').x, BOARD_COLS[3]);
    assert.equal(diagram.path.length, 0);
    assert.equal(diagram.main.length, 14);
    assert.deepEqual(diagram.labels.map((item) => item.text), ['Понять', 'Решить', 'Поставить', 'Ответить']);
    assert.equal(diagram.clientLabel.text, 'клиенту');
    assertClear(diagram);
  });

  it('routes every main link and every current turn path without crossing nodes', () => {
    for (const turn of [answerTurn, textTurn, openTurn, null]) {
      assertClear(diagramFor(turn));
    }
    const around = routeBoardPair('CL-1', 'SC-1');
    assert.equal(around.length >= 2, true);
    assert.equal(polylineHitsNodes(around, allBoardBoxes(), ['CL-1', 'SC-1']), false);
  });

  it('marks participating nodes and shows a short DM-1 result when it fits', () => {
    const diagram = diagramFor(answerTurn);
    const dm1 = diagram.nodes.find((node) => node.code === 'DM-1');
    const ai3 = diagram.nodes.find((node) => node.code === 'AI-3');
    assert.equal(dm1.onPath, true);
    assert.equal(dm1.caption, 'принял «Два»');
    assert.equal(ai3.inCode, false);
    assert.equal(ai3.onPath, false);
    assert.equal(diagram.path.some((line) => line.temporary && line.from === 'DM-2' && line.to === 'SC-1'), true);
    assert.equal(diagram.nodes.find((node) => node.code === 'ST-1').inCode, false);
  });

  it('keeps the default caption when the DM-1 result does not fit', () => {
    const longTurn = {
      ...answerTurn,
      steps: answerTurn.steps.map((step) => (
        step.id === 'DM-1' ? { ...step, output: { answerId: 'self' } } : step
      )),
    };
    const diagram = diagramFor(longTurn);
    assert.equal(diagram.nodes.find((node) => node.code === 'DM-1').caption, 'ответ');
  });
});

describe('board page', () => {
  it('draws the scheme, legend and missing blocks without the old step list', () => {
    const html = renderToStaticMarkup(createElement(BoardDiagram, {
      turn: answerTurn,
      questions,
      selectedCode: 'DM-1',
      onSelect() {},
    }));
    assert.equal(html.includes('Понять'), true);
    assert.equal(html.includes('этот ход'), true);
    assert.equal(html.includes('главные связи'), true);
    assert.equal(html.includes('нет в системе'), true);
    assert.equal(html.includes('клиенту'), true);
    assert.equal(html.includes('временный путь'), true);
    assert.equal(html.includes('принял «Два»'), true);
    assert.equal(html.includes('AI-3'), true);
  });
});

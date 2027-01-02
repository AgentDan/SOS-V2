import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardDiagram } from '../../components/BoardDiagram.jsx';
import { HubSidePanel } from '../../components/HubSidePanel.jsx';
import { HUB_BLOCKS } from '../index.js';
import { HUB_LINKS, mainHubLinks } from './links.js';
import {
  BOARD_COLS,
  BOARD_HEIGHT,
  BOARD_NODE_H,
  BOARD_NODE_W,
  BOARD_ROWS,
  BOARD_WIDTH,
  CLIENT_CODE,
  allBoardBoxes,
  buildBoardDiagram,
  focusBoardLines,
  isTemporaryBoardPair,
  polylineHitsNodes,
  routeBoardPair,
  turnBoardCodes,
  turnBoardPairs,
} from './board.js';
import { blockPanelNeighbors, summarizeIoFields } from './panel.js';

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

function diagramFor(turn, focusCode = null) {
  return buildBoardDiagram({ blocks: HUB_BLOCKS, turn, questions, focusCode });
}

function assertClear(lines, label) {
  const boxes = allBoardBoxes();
  for (const line of lines) {
    assert.equal(line.points.length >= 2, true, `${label} ${line.from}>${line.to} has no points`);
    assert.equal(
      polylineHitsNodes(line.points, boxes, [line.from, line.to]),
      false,
      `${label} ${line.from}>${line.to} hits a node`,
    );
    for (let i = 1; i < line.points.length; i += 1) {
      const a = line.points[i - 1];
      const b = line.points[i];
      assert.equal(a.x === b.x || a.y === b.y, true, `${label} ${line.from}>${line.to} is not orthogonal`);
    }
  }
}

describe('hub ready links', () => {
  it('marks only the implemented board links as ready', () => {
    assert.deepEqual(
      HUB_LINKS.filter((link) => link.ready).map((link) => link.id),
      ['CL-1A', 'CL-1B', 'AI-1B', 'DM-1A', 'SC-1', 'DM-5', 'DM-6'],
    );
  });
});

describe('board path', () => {
  it('reads the step order of a button answer, a text answer and an open chat', () => {
    assert.deepEqual(turnBoardCodes(answerTurn), ['CL-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6', CLIENT_CODE]);
    assert.deepEqual(
      turnBoardPairs(answerTurn).map((pair) => `${pair.from}>${pair.to}`),
      ['CL-1>DM-1', 'DM-1>DM-2', 'DM-2>SC-1', 'SC-1>DM-5', 'DM-5>DM-6', 'DM-6>клиент'],
    );
    assert.deepEqual(turnBoardCodes(textTurn), ['CL-1', 'AI-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6', CLIENT_CODE]);
    assert.deepEqual(turnBoardCodes(openTurn), ['CL-1', 'SC-1', 'DM-5', 'DM-6', CLIENT_CODE]);
    assert.equal(isTemporaryBoardPair('DM-2', 'SC-1'), true);
    assert.equal(isTemporaryBoardPair('SC-1', 'DM-5'), true);
    assert.equal(isTemporaryBoardPair('CL-1', 'SC-1'), true);
    assert.equal(isTemporaryBoardPair('CL-1', 'DM-1'), false);
    assert.equal(isTemporaryBoardPair('CL-1', 'AI-1'), false);
    assert.equal(isTemporaryBoardPair('DM-6', CLIENT_CODE), false);
  });
});

describe('board layout and routes', () => {
  it('places fourteen nodes and the client screen on the given columns and rows', () => {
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
    assert.equal(diagram.client.x, BOARD_COLS[3]);
    assert.equal(diagram.client.h, 32);
    assert.equal(diagram.lines.filter((line) => line.kind !== 'path').length, 18);
    assert.deepEqual(
      mainHubLinks().map((link) => `${link.from}>${link.to}`),
      HUB_LINKS.filter((link) => link.main === true).map((link) => `${link.from}>${link.to}`),
    );
    assert.equal(diagram.lines.find((line) => line.from === 'CL-1' && line.to === 'DM-1').kind, 'ready');
    assert.equal(diagram.lines.find((line) => line.from === 'DM-5' && line.to === 'DM-6').kind, 'ready');
    assert.equal(diagram.lines.find((line) => line.from === 'AI-3' && line.to === 'DM-1').kind, 'pending');
    assert.equal(diagram.nodes.find((node) => node.code === 'DM-6').caption, 'ответ клиенту');
    assert.deepEqual(diagram.labels.map((item) => item.text), ['Понять', 'Решить', 'Поставить', 'Ответить']);
    assertClear(diagram.lines, 'idle');
  });

  it('keeps main links, turn paths and every block focus clear of foreign nodes', () => {
    for (const turn of [answerTurn, textTurn, openTurn, null]) {
      assertClear(diagramFor(turn).lines, 'overview');
      for (const block of HUB_BLOCKS) {
        const focused = diagramFor(turn, block.code);
        assertClear(focused.lines, block.code);
        const expected = focusBoardLines(block.code, turnBoardCodes(turn));
        assert.equal(focused.lines.length, expected.length);
      }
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
    assert.equal(diagram.lines.some((line) => line.temporary && line.from === 'DM-2' && line.to === 'SC-1'), true);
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

describe('block panel from the shared list', () => {
  it('builds neighbors and captions from the shared links', () => {
    const dm6 = blockPanelNeighbors('DM-6', answerTurn);
    assert.deepEqual(dm6.incoming.map((row) => row.code), ['AI-2', 'AI-3', 'DM-1', 'ST-1', 'ST-2', 'DM-5']);
    assert.equal(dm6.outgoing[0].label, 'экран');
    assert.equal(dm6.outgoing[0].caption, 'на экран');
    assert.equal(dm6.incoming.find((row) => row.code === 'DM-5').caption, 'выбран вопрос');
    assert.equal(dm6.incoming.find((row) => row.code === 'AI-3').title.includes('переспросить'), true);

    const cl1 = blockPanelNeighbors('CL-1', answerTurn);
    assert.equal(cl1.incoming.length, 1);
    assert.equal(cl1.incoming[0].label, 'клиент');
    assert.equal(cl1.incoming[0].caption, 'сообщение');

    const dm2 = blockPanelNeighbors('DM-2', answerTurn);
    const temp = dm2.outgoing.find((row) => row.code === 'SC-1');
    assert.equal(temp.temporary, true);
    assert.equal(temp.caption, 'временный путь');
    assert.equal(HUB_LINKS.some((link) => link.from === 'DM-2' && link.to === 'SC-1'), false);

    const st2 = blockPanelNeighbors('ST-2', null);
    assert.equal(st2.incoming.length + st2.outgoing.length, 7);
  });

  it('shortens incoming and outgoing fields', () => {
    assert.deepEqual(
      summarizeIoFields({ type: 'answer', payload: { value: 'two' }, extra: 1 }),
      { lines: ['type: answer', 'payload: 1'], extra: 1 },
    );
    assert.deepEqual(
      summarizeIoFields({ scene: { items: [1, 2, 3] } }),
      { lines: ['scene: 1'], extra: 0 },
    );
    assert.deepEqual(
      summarizeIoFields({ items: [1, 2, 3] }),
      { lines: ['items: 3'], extra: 0 },
    );
    assert.deepEqual(
      summarizeIoFields({ a: 1, b: 2, c: 3 }, 1),
      { lines: ['a: 1'], extra: 2 },
    );
  });
});

describe('board page', () => {
  it('draws the scheme, legend and missing blocks without the old step list', () => {
    const html = renderToStaticMarkup(createElement(BoardDiagram, {
      turn: answerTurn,
      questions,
      selectedCode: null,
      onSelect() {},
    }));
    assert.equal(html.includes('Понять'), true);
    assert.equal(html.includes('этот ход'), true);
    assert.equal(html.includes('работает'), true);
    assert.equal(html.includes('ещё не сделано'), true);
    assert.equal(html.includes('нет в системе'), true);
    assert.equal(html.includes('главные связи'), false);
    assert.equal(html.includes('>клиенту<'), false);
    assert.equal(html.includes('экран клиента'), true);
    assert.equal(html.includes('ответ клиенту'), true);
    assert.equal(html.includes('временный путь'), true);
    assert.equal(html.includes('принял «Два»'), true);
    assert.equal(html.includes('AI-3'), true);
  });

  it('shows the side panel title, neighbors and shortened fields', () => {
    const html = renderToStaticMarkup(createElement(HubSidePanel, {
      blockCode: 'DM-1',
      turn: {
        ...answerTurn,
        steps: answerTurn.steps.map((step) => (step.id === 'DM-1' ? { ...step, ms: 18 } : step)),
      },
      questions,
    }));
    assert.equal(html.includes('DM-1 · Receive'), true);
    assert.equal(html.includes('Ответ понят'), true);
    assert.equal(html.includes('18 ms'), true);
    assert.equal(html.includes('Откуда'), true);
    assert.equal(html.includes('Куда'), true);
    assert.equal(html.includes('нажал кнопку'), true);
    assert.equal(html.includes('Пришло'), true);
    assert.equal(html.includes('type: answer'), true);
  });
});

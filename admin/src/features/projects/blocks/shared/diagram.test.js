import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BlockDiagram } from '../../components/BlockDiagram.jsx';
import { PULT_BLOCKS, pultBlockByCode } from '../index.js';
import { PULT_LINKS } from './links.js';
import { buildBlockDiagram, CLIENT_CODE } from './diagram.js';

const questions = [
  {
    id: 'Q-01',
    text: { ru: 'Для кого?', en: 'Who is it for?', sr: '' },
    answers: [
      { id: 'self', label: { ru: 'Для себя', en: 'For myself', sr: '' } },
    ],
  },
];

const answerTurn = {
  id: 't-answer',
  packetType: 'answer',
  questionId: 'Q-01',
  steps: [
    { id: 'CL-1', input: { type: 'answer', payload: { questionId: 'Q-01', value: 'self' } }, output: { type: 'answer' } },
    { id: 'DM-1', input: { type: 'answer' }, output: { answerId: 'self' } },
    { id: 'DM-2', input: { answerId: 'self' }, output: { remembered: { answerId: 'self' } } },
    { id: 'SC-1', input: { remembered: { answerId: 'self' } }, output: { scene: { items: [] } } },
    { id: 'DM-5', input: { scene: { items: [] } }, output: { currentQuestionId: 'Q-02' } },
    { id: 'DM-6', input: { currentQuestionId: 'Q-02' }, output: { question: { id: 'Q-02' } } },
  ],
};

function diagramFor(code, turn) {
  return buildBlockDiagram({
    block: pultBlockByCode(code),
    blocks: PULT_BLOCKS,
    turn,
    questions,
  });
}

function codes(nodes) {
  return nodes.map((node) => node.code);
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function assertNoOverlap(diagram) {
  const nodes = [diagram.center, ...diagram.left, ...diagram.right];
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      assert.equal(overlaps(nodes[i], nodes[j]), false, `${nodes[i].id} overlaps ${nodes[j].id}`);
    }
    assert.equal(nodes[i].x >= 0, true);
    assert.equal(nodes[i].x + nodes[i].w <= diagram.width, true);
    assert.equal((nodes[i].captionLines || []).join(' ').includes('…'), false);
    assert.equal((nodes[i].caption || '').includes('связ'), false);
  }
}

describe('pult ready links', () => {
  it('marks only the implemented board links as ready', () => {
    assert.deepEqual(
      PULT_LINKS.filter((link) => link.ready).map((link) => link.id),
      ['CL-1A', 'CL-1B', 'AI-1B', 'DM-1A', 'SC-1', 'DM-5', 'DM-6'],
    );
  });
});

describe('block diagram', () => {
  it('draws DM-1 on a button answer as CL-1 → DM-1 → DM-2', () => {
    const diagram = diagramFor('DM-1', answerTurn);
    const leftPath = diagram.left.find((node) => node.code === 'CL-1');
    const rightPath = diagram.right.find((node) => node.code === 'DM-2');
    const inArrow = diagram.arrows.find((arrow) => arrow.id === 'in-CL-1');
    const outArrow = diagram.arrows.find((arrow) => arrow.id === 'out-DM-2');

    assert.equal(diagram.width, 680);
    assert.equal(diagram.left[0].w, 150);
    assert.equal(diagram.left[0].h, 56);
    assert.equal(diagram.center.w, 136);
    assert.equal(diagram.center.x, 272);
    assert.equal(diagram.left[0].x, 40);
    assert.equal(diagram.right[0].x, 490);
    assert.equal(diagram.path.from, 'CL-1');
    assert.equal(diagram.path.to, 'DM-2');
    assert.equal(leftPath.onPath, true);
    assert.equal(leftPath.caption, 'нажал кнопку');
    assert.equal(rightPath.onPath, true);
    assert.equal(rightPath.caption, 'записать ответ');
    assert.equal(diagram.center.caption, 'принял «Для себя»');
    assert.equal(inArrow.kind, 'path');
    assert.equal(outArrow.kind, 'path');
    assert.equal(inArrow.clickable, true);
    assert.equal(outArrow.clickable, true);
    assert.equal(diagram.left.find((node) => node.code === 'AI-1').onPath, false);
    assert.equal(diagram.left.find((node) => node.code === 'AI-1').caption, 'слово найдено');
    assert.equal(diagram.arrows.find((arrow) => arrow.id === 'in-AI-1').kind, 'ready');
    assert.equal(diagram.right.find((node) => node.code === 'DM-6').caption, 'переспросить');
    assert.equal(diagram.arrows.find((arrow) => arrow.id === 'out-DM-6').kind, 'pending');
    assert.equal(diagram.arrows.filter((arrow) => arrow.side === 'in').every((arrow) => (
      arrow.x2 === diagram.incomingTip.x - 10 && arrow.y2 === diagram.incomingTip.y
    )), true);
    assert.equal(diagram.incomingTip.kind, 'path');
    assertNoOverlap(diagram);
  });

  it('adds a temporary orange path from DM-2 to SC-1', () => {
    const diagram = diagramFor('DM-2', answerTurn);
    const temp = diagram.right.find((node) => node.code === 'SC-1');
    const board = diagram.right.find((node) => node.code === 'NP-1');
    const tempArrow = diagram.arrows.find((arrow) => arrow.id === 'out-SC-1');

    assert.equal(diagram.path.from, 'DM-1');
    assert.equal(diagram.path.to, 'SC-1');
    assert.equal(temp.temporary, true);
    assert.equal(temp.caption, 'временный путь');
    assert.equal(temp.onPath, true);
    assert.equal(tempArrow.kind, 'path');
    assert.equal(board.inCode, false);
    assert.equal(board.caption, 'нет в системе');
    assert.equal(diagram.arrows.find((arrow) => arrow.id === 'out-NP-1').kind, 'missing');
    assert.equal(PULT_LINKS.some((link) => link.from === 'DM-2' && link.to === 'SC-1'), false);
    assertNoOverlap(diagram);
  });

  it('puts the client on the left of CL-1', () => {
    const diagram = diagramFor('CL-1', answerTurn);
    assert.deepEqual(codes(diagram.left), [CLIENT_CODE]);
    assert.equal(diagram.left[0].onPath, true);
    assert.equal(diagram.left[0].caption, 'сообщение');
    assert.equal(diagram.center.caption, 'принять сообщение');
    assert.equal(diagram.arrows.find((arrow) => arrow.side === 'in').kind, 'path');
    assert.equal(diagram.path.from, CLIENT_CODE);
    assert.equal(diagram.path.to, 'DM-1');
    assert.equal(diagram.right.find((node) => node.code === 'DM-1').onPath, true);
    assert.equal(diagram.right.find((node) => node.code === 'DM-1').caption, 'нажал кнопку');
    assertNoOverlap(diagram);
  });

  it('puts the client on the right of DM-6 and keeps six unique nodes on the left', () => {
    const diagram = diagramFor('DM-6', answerTurn);
    assert.deepEqual(codes(diagram.left), ['AI-2', 'AI-3', 'DM-1', 'ST-1', 'ST-2', 'DM-5']);
    assert.equal(new Set(codes(diagram.left)).size, 6);
    assert.deepEqual(codes(diagram.right), [CLIENT_CODE]);
    assert.equal(diagram.right[0].onPath, true);
    assert.equal(diagram.right[0].caption, 'на экран');
    assert.equal(diagram.left.find((node) => node.code === 'DM-5').onPath, true);
    assert.equal(diagram.left.find((node) => node.code === 'DM-5').caption, 'выбран вопрос');
    assert.equal(diagram.left.find((node) => node.code === 'AI-3').caption, 'нет в системе');
    assert.equal(diagram.left.find((node) => node.code === 'AI-3').tooltip.includes('переспросить') || diagram.left.find((node) => node.code === 'AI-3').tooltip.includes('уверенность'), true);
    assert.equal(diagram.arrows.find((arrow) => arrow.id === 'in-AI-3').kind, 'missing');
    assert.equal(diagram.arrows.find((arrow) => arrow.id === 'in-DM-5').kind, 'path');
    assert.equal(diagram.center.caption, 'ответить клиенту');
    assert.equal(diagram.height > diagramFor('CL-1', answerTurn).height, true);
    assert.equal(diagram.left[1].y - diagram.left[0].y, 80);
    assertNoOverlap(diagram);
  });

  it('keeps board links gray when the block did not take part in the turn', () => {
    const diagram = diagramFor('AI-1', answerTurn);
    assert.equal(diagram.path.participated, false);
    assert.equal(diagram.left.every((node) => node.onPath === false), true);
    assert.equal(diagram.right.every((node) => node.onPath === false), true);
    assert.equal(diagram.arrows.every((arrow) => arrow.kind !== 'path'), true);
    assert.equal(diagram.arrows.every((arrow) => arrow.clickable === false), true);
    assert.equal(diagram.arrows.find((arrow) => arrow.id === 'in-CL-1').kind, 'ready');
    assert.equal(diagram.incomingTip.kind, 'ready');
    assert.equal(diagram.center.caption, 'искать слово');
    assertNoOverlap(diagram);
  });

  it('draws the board without a turn path when no turn is selected', () => {
    const diagram = diagramFor('DM-1', null);
    assert.equal(diagram.path.hasTurn, false);
    assert.equal(diagram.path.participated, false);
    assert.equal(diagram.center.onPath, false);
    assert.equal(diagram.center.caption, 'принять ответ');
    assert.equal(diagram.arrows.some((arrow) => arrow.kind === 'path'), false);
    assert.equal(diagram.left.some((node) => node.clickable), false);
    assert.equal(diagram.right.some((node) => node.clickable), false);
    assert.deepEqual(codes(diagram.left), ['CL-1', 'AI-1', 'AI-3']);
    assertNoOverlap(diagram);
  });

  it('grows the DM-1 node when the accepted answer needs a second line', () => {
    const longQuestions = [{
      id: 'Q-01',
      answers: [{ id: 'self', label: { ru: 'Для сотрудников большого офиса', en: '', sr: '' } }],
    }];
    const diagram = buildBlockDiagram({
      block: pultBlockByCode('DM-1'),
      blocks: PULT_BLOCKS,
      turn: answerTurn,
      questions: longQuestions,
    });
    assert.equal(diagram.center.captionLines.length > 1, true);
    assert.equal(diagram.center.h > 76, true);
    assertNoOverlap(diagram);
  });
});

describe('block diagram page', () => {
  it('shows the title, turn line and diagram without the old block tabs', () => {
    const html = renderToStaticMarkup(createElement(BlockDiagram, {
      block: pultBlockByCode('DM-1'),
      turn: answerTurn,
      questions,
    }));
    assert.equal(html.includes('DM-1 · Receive · Understand'), true);
    assert.equal(html.includes('В этом ходе:'), true);
    assert.equal(html.includes('>Связи<'), false);
    assert.equal(html.includes('Настройки'), false);
    assert.equal(html.includes('Links in'), false);
    assert.equal(html.includes('title="Это приёмщик:'), true);
    assert.equal(html.includes('>Это приёмщик'), false);
    assert.equal(html.includes('этот ход'), true);
    assert.equal(html.includes('может быть'), true);
    assert.equal(html.includes('ещё не сделано'), true);
    assert.equal(html.includes('нет в системе'), true);
    assert.equal(html.includes('2 связи'), false);
    assert.equal(html.includes('…'), false);
    assert.equal(html.includes('принял'), true);
    assert.equal(html.includes('нажал кнопку'), true);
  });

  it('shows the step time in the block analysis', () => {
    const html = renderToStaticMarkup(createElement(BlockDiagram, {
      block: pultBlockByCode('DM-1'),
      turn: {
        ...answerTurn,
        steps: answerTurn.steps.map((step) => (step.id === 'DM-1' ? { ...step, ms: 18 } : step)),
      },
      questions,
    }));
    assert.equal(html.includes('18 ms'), true);
  });
});

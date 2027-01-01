import { blockStepInTurn, turnSteps } from '../../model/pult.js';
import { CLIENT_IN_LINK, PULT_LINKS } from './links.js';

export const CLIENT_CODE = 'клиент';

const VIEW_W = 680;
const LEFT_X = 40;
const CENTER_X = 272;
const RIGHT_X = 490;
const SIDE_W = 150;
const SIDE_H = 56;
const CENTER_W = 136;
const CENTER_H = 76;
const STEP_Y = 80;
const PAD_Y = 12;
const ARROW_TIP = 10;
const SIDE_WRAP = 18;
const CENTER_WRAP = 16;
const LINE_H = 14;

function blockMap(blocks) {
  return new Map((Array.isArray(blocks) ? blocks : []).map((block) => [block.code, block]));
}

function inCodeOf(code, byCode) {
  if (code === CLIENT_CODE) return true;
  const block = byCode.get(code);
  return Boolean(block) && block.inCode !== false;
}

function titleOf(code, byCode) {
  if (code === CLIENT_CODE) return CLIENT_CODE;
  return byCode.get(code)?.title || code;
}

export function wrapCaption(text, maxChars) {
  const value = typeof text === 'string' ? text.trim() : '';
  if (!value) return [];
  const words = value.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && next.length > maxChars) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function groupNeighbors(links, side) {
  const groups = [];
  const indexByCode = new Map();
  for (const link of links) {
    const code = side === 'in' ? link.from : link.to;
    if (!code) continue;
    if (!indexByCode.has(code)) {
      indexByCode.set(code, groups.length);
      groups.push({ code, links: [link], temporary: false });
    } else {
      groups[indexByCode.get(code)].links.push(link);
    }
  }
  return groups;
}

function captionFor(group) {
  if (group.temporary) return 'временный путь';
  return group.links[0]?.caption || group.links[0]?.what || '';
}

function tooltipFor(group) {
  if (group.temporary) return 'временный путь';
  return group.links.map((link) => `${link.id}: ${link.what}`).join('\n');
}

function groupReady(group) {
  if (group.temporary) return false;
  return group.links.some((link) => link.ready === true);
}

export function turnPathForBlock(turn, code) {
  if (!turn) {
    return { hasTurn: false, participated: false, from: null, to: null, step: null };
  }
  const steps = turnSteps(turn);
  const step = blockStepInTurn(turn, code);
  if (!step) {
    return { hasTurn: true, participated: false, from: null, to: null, step: null };
  }
  const index = steps.findIndex((item) => item.id === code);
  const from = index <= 0 ? CLIENT_CODE : (steps[index - 1]?.id || CLIENT_CODE);
  const to = index < 0 || index === steps.length - 1 ? CLIENT_CODE : (steps[index + 1]?.id || CLIENT_CODE);
  return { hasTurn: true, participated: true, from, to, step };
}

function addTemporary(groups, code) {
  if (!code || groups.some((group) => group.code === code)) return groups;
  return [...groups, {
    code,
    temporary: true,
    links: [{ id: `TEMP-${code}`, from: code, to: code, what: 'временный путь', caption: 'временный путь', ready: false }],
  }];
}

function arrowKind({ onPath, fromMissing, toMissing, ready }) {
  if (onPath) return 'path';
  if (fromMissing || toMissing) return 'missing';
  if (ready) return 'ready';
  return 'pending';
}

function columnTops(count, height) {
  if (!count) return [];
  const stackH = SIDE_H + (count - 1) * STEP_Y;
  const start = Math.max(PAD_Y, (height - stackH) / 2);
  return Array.from({ length: count }, (_, index) => start + index * STEP_Y);
}

function sideCaptionLines(group, inCode) {
  if (!inCode) return ['нет в системе'];
  return wrapCaption(captionFor(group), SIDE_WRAP);
}

function placeNodes(groups, { x, tops, byCode, onPathCode, clickableSide }) {
  return groups.map((group, index) => {
    const onPath = Boolean(onPathCode) && group.code === onPathCode;
    const inCode = inCodeOf(group.code, byCode);
    const caption = inCode ? captionFor(group) : 'нет в системе';
    return {
      id: `${clickableSide}-${group.code}`,
      code: group.code,
      title: titleOf(group.code, byCode),
      caption,
      captionLines: sideCaptionLines(group, inCode),
      tooltip: tooltipFor(group),
      temporary: group.temporary === true,
      inCode,
      onPath,
      clickable: onPath,
      io: onPath ? clickableSide : null,
      x,
      y: tops[index],
      w: SIDE_W,
      h: SIDE_H,
    };
  });
}

function centerCaptionOf(block, path, questions, turn) {
  if (!block) return '';
  if (path.participated && typeof block.diagramTurnCaption === 'function') {
    return block.diagramTurnCaption(path.step, questions, turn) || block.diagramCaption || '';
  }
  if (typeof block.diagramCaption === 'function') {
    return block.diagramCaption(path.step, questions, turn) || '';
  }
  return typeof block.diagramCaption === 'string' ? block.diagramCaption : '';
}

export function buildBlockDiagram({ block, blocks, turn, questions, links = PULT_LINKS } = {}) {
  const code = block?.code || '';
  const byCode = blockMap(blocks);
  const path = turnPathForBlock(turn, code);
  const incoming = (Array.isArray(links) ? links : []).filter((link) => link.to === code);
  const outgoing = (Array.isArray(links) ? links : []).filter((link) => link.from === code);

  let leftGroups = groupNeighbors(incoming, 'in');
  let rightGroups = groupNeighbors(outgoing, 'out');

  if (code === 'CL-1' && !leftGroups.some((group) => group.code === CLIENT_CODE)) {
    leftGroups = [{
      code: CLIENT_CODE,
      temporary: false,
      links: [CLIENT_IN_LINK],
    }, ...leftGroups];
  }

  if (path.participated) {
    leftGroups = addTemporary(leftGroups, path.from);
    rightGroups = addTemporary(rightGroups, path.to);
  }

  const centerMissing = block ? block.inCode === false : !inCodeOf(code, byCode);
  const rawCenterCaption = centerMissing ? 'нет в системе' : centerCaptionOf(block, path, questions, turn);
  const centerLines = wrapCaption(rawCenterCaption, CENTER_WRAP);
  const centerH = Math.max(CENTER_H, 28 + Math.max(centerLines.length, 1) * LINE_H + 16);

  const rows = Math.max(leftGroups.length, rightGroups.length, 1);
  const stackH = SIDE_H + (rows - 1) * STEP_Y;
  const height = PAD_Y * 2 + Math.max(centerH, stackH);
  const leftTops = columnTops(leftGroups.length, height);
  const rightTops = columnTops(rightGroups.length, height);
  const centerY = (height - centerH) / 2;

  const left = placeNodes(leftGroups, {
    x: LEFT_X,
    tops: leftTops,
    byCode,
    onPathCode: path.participated ? path.from : null,
    clickableSide: 'in',
  });
  const right = placeNodes(rightGroups, {
    x: RIGHT_X,
    tops: rightTops,
    byCode,
    onPathCode: path.participated ? path.to : null,
    clickableSide: 'out',
  });

  const center = {
    id: `center-${code}`,
    code,
    title: block?.title || titleOf(code, byCode),
    caption: rawCenterCaption,
    captionLines: centerLines,
    tooltip: rawCenterCaption,
    temporary: false,
    inCode: !centerMissing,
    onPath: path.participated,
    clickable: false,
    io: null,
    x: CENTER_X,
    y: centerY,
    w: CENTER_W,
    h: centerH,
  };

  const joinX = center.x;
  const joinY = center.y + center.h / 2;
  const arrows = [];

  left.forEach((node, index) => {
    const group = leftGroups[index];
    const onPath = path.participated && node.code === path.from;
    arrows.push({
      id: `in-${node.code}`,
      from: node.code,
      to: code,
      side: 'in',
      kind: arrowKind({
        onPath,
        fromMissing: !node.inCode,
        toMissing: centerMissing,
        ready: groupReady(group),
      }),
      clickable: onPath,
      io: onPath ? 'in' : null,
      x1: node.x + node.w,
      y1: node.y + node.h / 2,
      x2: joinX - ARROW_TIP,
      y2: joinY,
      tipX: joinX,
      tipY: joinY,
    });
  });

  right.forEach((node, index) => {
    const group = rightGroups[index];
    const onPath = path.participated && node.code === path.to;
    arrows.push({
      id: `out-${node.code}`,
      from: code,
      to: node.code,
      side: 'out',
      kind: arrowKind({
        onPath,
        fromMissing: centerMissing,
        toMissing: !node.inCode,
        ready: groupReady(group),
      }),
      clickable: onPath,
      io: onPath ? 'out' : null,
      x1: center.x + center.w,
      y1: joinY,
      x2: node.x - ARROW_TIP,
      y2: node.y + node.h / 2,
      tipX: node.x,
      tipY: node.y + node.h / 2,
    });
  });

  const incomingPath = path.participated && left.some((node) => node.onPath);

  return {
    width: VIEW_W,
    height,
    center,
    left,
    right,
    arrows,
    incomingTip: {
      x: joinX,
      y: joinY,
      kind: incomingPath ? 'path' : 'ready',
    },
    path,
    step: path.step,
  };
}

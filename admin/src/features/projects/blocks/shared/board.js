import { blockStepInTurn, turnSteps } from '../../model/hub.js';
import { HUB_LINKS, mainHubLinks } from './links.js';

export const CLIENT_CODE = 'клиент';
export const BOARD_VIEW_X = -2;
export const BOARD_VIEW_Y = 0;
export const BOARD_WIDTH = 714;
export const BOARD_HEIGHT = 336;
export const BOARD_NODE_W = 116;
export const BOARD_NODE_H = 48;
export const BOARD_CLIENT_H = 32;
export const BOARD_COLS = [88, 240, 392, 544];
export const BOARD_ROWS = [12, 100, 188, 276];
export const BOARD_LABEL_X = 8;
export const BOARD_CORNER = 6;
export const BOARD_ARROW = 8;

const CAPTION_FIT = 16;

export const BOARD_LAYOUT = [
  { code: 'CL-1', col: 0, row: 0 },
  { code: 'AI-1', col: 1, row: 0 },
  { code: 'AI-2', col: 2, row: 0 },
  { code: 'AI-3', col: 3, row: 0 },
  { code: 'DM-1', col: 0, row: 1 },
  { code: 'DM-2', col: 1, row: 1 },
  { code: 'NP-1', col: 2, row: 1 },
  { code: 'DM-3', col: 3, row: 1 },
  { code: 'ST-1', col: 0, row: 2 },
  { code: 'ST-2', col: 1, row: 2 },
  { code: 'SC-1', col: 2, row: 2 },
  { code: CLIENT_CODE, col: 3, row: 2 },
  { code: 'DM-4', col: 1, row: 3 },
  { code: 'DM-5', col: 2, row: 3 },
  { code: 'DM-6', col: 3, row: 3 },
];

export const BOARD_ROW_LABELS = [
  { text: 'Понять', row: 0 },
  { text: 'Решить', row: 1 },
  { text: 'Поставить', row: 2 },
  { text: 'Ответить', row: 3 },
];

const LAYOUT_BY_CODE = new Map(BOARD_LAYOUT.map((item) => [item.code, item]));

function pairKey(from, to) {
  return `${from}>${to}`;
}

const MAIN_PAIR_SET = new Set(mainHubLinks().map((link) => pairKey(link.from, link.to)));
const BOARD_LINK_SET = new Set(
  HUB_LINKS
    .filter((link) => LAYOUT_BY_CODE.has(link.from) && LAYOUT_BY_CODE.has(link.to))
    .map((link) => pairKey(link.from, link.to)),
);

export function isBoardCode(code) {
  return LAYOUT_BY_CODE.has(code);
}

export function isClientCode(code) {
  return code === CLIENT_CODE;
}

export function isMainBoardPair(from, to) {
  return MAIN_PAIR_SET.has(pairKey(from, to));
}

export function isBoardLinkPair(from, to) {
  return BOARD_LINK_SET.has(pairKey(from, to));
}

export function isTemporaryBoardPair(from, to) {
  return !isMainBoardPair(from, to) && !isBoardLinkPair(from, to);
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

export function boardNodeBox(code) {
  const place = LAYOUT_BY_CODE.get(code);
  if (!place) return null;
  const pad = code === CLIENT_CODE ? 8 : 0;
  const x = BOARD_COLS[place.col];
  const y = BOARD_ROWS[place.row] + pad;
  const h = BOARD_NODE_H - 2 * pad;
  return {
    code,
    col: place.col,
    row: place.row,
    x,
    y,
    w: BOARD_NODE_W,
    h,
    cx: x + BOARD_NODE_W / 2,
    cy: y + h / 2,
    right: x + BOARD_NODE_W,
    bottom: y + h,
  };
}

export function allBoardBoxes() {
  return BOARD_LAYOUT.map((item) => boardNodeBox(item.code));
}

function gapY(row, shift) {
  return BOARD_ROWS[row] + BOARD_NODE_H + 20 + shift;
}

function laneX(col, shift) {
  return BOARD_COLS[col] + BOARD_NODE_W + 18 + shift;
}

function point(x, y) {
  return { x, y };
}

function fromPairs(pairs) {
  return (Array.isArray(pairs) ? pairs : []).map((item) => point(item[0], item[1]));
}

function samePoint(a, b) {
  return a.x === b.x && a.y === b.y;
}

export function simplifyPolyline(points) {
  const list = [];
  for (const item of points) {
    if (!item) continue;
    const next = point(item.x, item.y);
    if (list.length && samePoint(list[list.length - 1], next)) continue;
    list.push(next);
  }
  const compact = [];
  for (const item of list) {
    if (compact.length >= 2) {
      const a = compact[compact.length - 2];
      const b = compact[compact.length - 1];
      const colinear = (a.x === b.x && b.x === item.x) || (a.y === b.y && b.y === item.y);
      if (colinear) {
        compact[compact.length - 1] = item;
        continue;
      }
    }
    compact.push(item);
  }
  return compact;
}

export function polylineLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.abs(points[i].x - points[i - 1].x) + Math.abs(points[i].y - points[i - 1].y);
  }
  return total;
}

export function segmentHitsRect(x1, y1, x2, y2, rect, pad = 0.75) {
  const left = rect.x + pad;
  const right = rect.x + rect.w - pad;
  const top = rect.y + pad;
  const bottom = rect.y + rect.h - pad;
  if (right <= left || bottom <= top) return false;
  if (x1 === x2) {
    if (x1 <= left || x1 >= right) return false;
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    return minY < bottom && maxY > top;
  }
  if (y1 === y2) {
    if (y1 <= top || y1 >= bottom) return false;
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    return minX < right && maxX > left;
  }
  return true;
}

export function polylineHitsNodes(points, nodes, exceptCodes = []) {
  const skip = new Set(exceptCodes);
  const boxes = (Array.isArray(nodes) ? nodes : []).filter((node) => node && !skip.has(node.code));
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    for (const box of boxes) {
      if (segmentHitsRect(a.x, a.y, b.x, b.y, box)) return true;
    }
  }
  return false;
}

export function routeBoardPair(from, to, shift = 0, outDx = 0, inDx = 0) {
  const a = boardNodeBox(from);
  const b = boardNodeBox(to);
  if (!a || !b || from === to) return [];

  if (a.row === b.row && Math.abs(a.col - b.col) === 1) {
    return simplifyPolyline(fromPairs(
      a.col < b.col ? [[a.right, a.cy], [b.x, b.cy]] : [[a.x, a.cy], [b.right, b.cy]],
    ));
  }
  if (a.col === b.col && Math.abs(a.row - b.row) === 1) {
    const x = a.cx + (outDx || inDx);
    return simplifyPolyline(fromPairs(
      a.row < b.row ? [[x, a.bottom], [x, b.y]] : [[x, a.y], [x, b.bottom]],
    ));
  }

  const ax = a.cx + outDx;
  const bx = b.cx + inDx;
  if (a.row === b.row) {
    const y = a.row < 3 ? gapY(a.row, shift) : gapY(a.row - 1, shift);
    const edge = a.row < 3 ? 'bottom' : 'y';
    return simplifyPolyline(fromPairs([[ax, a[edge]], [ax, y], [bx, y], [bx, b[edge]]]));
  }

  const down = a.row < b.row;
  const y1 = down ? gapY(a.row, shift) : gapY(a.row - 1, shift);
  const y2 = down ? gapY(b.row - 1, shift) : gapY(b.row, shift);
  const start = [ax, down ? a.bottom : a.y];
  const end = [bx, down ? b.y : b.bottom];
  if (y1 === y2) {
    return simplifyPolyline(fromPairs([start, [ax, y1], [bx, y1], end]));
  }

  let best = null;
  for (let col = -1; col < 4; col += 1) {
    const x = col < 0 ? BOARD_COLS[0] - 14 + shift / 2 : laneX(col, shift / 2);
    const dist = Math.abs(x - ax) + Math.abs(x - bx) + (col < 0 || col === 3 ? 1 : 0);
    if (!best || dist < best.d) best = { x, d: dist };
  }
  return simplifyPolyline(fromPairs([
    start,
    [ax, y1],
    [best.x, y1],
    [best.x, y2],
    [bx, y2],
    end,
  ]));
}

export function turnBoardCodes(turn) {
  const codes = [];
  for (const step of turnSteps(turn)) {
    if (!LAYOUT_BY_CODE.has(step?.id) || step.id === CLIENT_CODE) continue;
    if (codes[codes.length - 1] === step.id) continue;
    codes.push(step.id);
  }
  if (codes[codes.length - 1] === 'DM-6') codes.push(CLIENT_CODE);
  return codes;
}

export function turnBoardPairs(turn) {
  const codes = turnBoardCodes(turn);
  const pairs = [];
  for (let i = 1; i < codes.length; i += 1) {
    pairs.push({ from: codes[i - 1], to: codes[i] });
  }
  return pairs;
}

export function turnPathCodes(turn) {
  return turnBoardCodes(turn);
}

function groupedPairs(code, links = HUB_LINKS) {
  const map = new Map();
  for (const link of Array.isArray(links) ? links : []) {
    if (link.from !== code && link.to !== code) continue;
    const key = pairKey(link.from, link.to);
    const group = map.get(key) || { from: link.from, to: link.to, ready: false, items: [] };
    group.ready = group.ready || link.ready === true;
    group.items.push(link);
    map.set(key, group);
  }
  return [...map.values()];
}

export function focusBoardLines(code, path, links = HUB_LINKS) {
  const list = groupedPairs(code, links);
  const steps = Array.isArray(path) ? path : [];
  steps.forEach((step, index) => {
    const next = steps[index + 1];
    if (!next || (step !== code && next !== code)) return;
    if (list.some((group) => group.from === step && group.to === next)) return;
    list.push({ from: step, to: next, ready: true, temp: true, items: [] });
  });
  return list.map((group) => {
    const incoming = group.to === code;
    return {
      ...group,
      incoming,
      hot: steps.some((step, index) => step === group.from && steps[index + 1] === group.to),
      points: routeBoardPair(
        group.from,
        group.to,
        incoming ? -6 : 6,
        incoming ? 0 : 16,
        incoming ? -16 : 0,
      ),
    };
  });
}

function blockMap(blocks) {
  return new Map((Array.isArray(blocks) ? blocks : []).map((block) => [block.code, block]));
}

function codeInSystem(code, byCode) {
  if (code === CLIENT_CODE) return true;
  const block = byCode.get(code);
  return Boolean(block) && block.inCode !== false;
}

function captionFits(text) {
  const value = typeof text === 'string' ? text.trim() : '';
  if (!value) return false;
  return wrapCaption(value, CAPTION_FIT).length === 1 && value.length <= CAPTION_FIT;
}

function nodeCaption(block, turn, questions) {
  const fallback = typeof block?.boardCaption === 'string' ? block.boardCaption : '';
  if (!turn || !block) return fallback;
  const step = blockStepInTurn(turn, block.code);
  if (!step) return fallback;
  if (typeof block.diagramTurnCaption === 'function') {
    const result = block.diagramTurnCaption(step, questions, turn) || '';
    if (captionFits(result)) return result;
  }
  return fallback;
}

function lineKind(ready, hot) {
  if (hot) return 'path';
  if (ready) return 'ready';
  return 'pending';
}

export function neighborCodes(code, lines) {
  const set = new Set([code]);
  for (const line of Array.isArray(lines) ? lines : []) {
    if (line.from === code) set.add(line.to);
    if (line.to === code) set.add(line.from);
  }
  return set;
}

export function buildBoardDiagram({ blocks, turn, questions, focusCode = null } = {}) {
  const byCode = blockMap(blocks);
  const involved = new Set();
  const failed = new Set();
  for (const step of turnSteps(turn)) {
    if (!LAYOUT_BY_CODE.has(step?.id) || step.id === CLIENT_CODE) continue;
    involved.add(step.id);
    if (step.error) failed.add(step.id);
  }

  const path = turnBoardCodes(turn);
  const pathPairs = new Set(turnBoardPairs(turn).map((pair) => pairKey(pair.from, pair.to)));

  const nodes = BOARD_LAYOUT.filter((place) => place.code !== CLIENT_CODE).map((place) => {
    const box = boardNodeBox(place.code);
    const block = byCode.get(place.code);
    const inCode = Boolean(block) && block.inCode !== false;
    return {
      ...box,
      title: block?.title || place.code,
      caption: nodeCaption(block, turn, questions),
      inCode,
      onPath: involved.has(place.code),
      failed: failed.has(place.code),
    };
  });

  const client = {
    ...boardNodeBox(CLIENT_CODE),
    title: 'экран клиента',
    caption: 'экран клиента',
  };

  const boxes = allBoardBoxes();
  let lines = [];

  if (focusCode && LAYOUT_BY_CODE.has(focusCode) && focusCode !== CLIENT_CODE) {
    lines = focusBoardLines(focusCode, path).map((group) => ({
      id: `focus-${group.from}-${group.to}`,
      from: group.from,
      to: group.to,
      ready: group.ready === true,
      kind: lineKind(group.ready === true || group.temp === true, group.hot),
      temporary: group.temp === true,
      arrow: true,
      hot: group.hot === true,
      points: group.points,
    }));
  } else {
    const main = mainHubLinks().map((link) => ({
      id: `main-${link.from}-${link.to}`,
      from: link.from,
      to: link.to,
      ready: link.ready === true,
      kind: lineKind(link.ready === true, false),
      temporary: false,
      arrow: false,
      hot: false,
      points: routeBoardPair(link.from, link.to),
    }));
    const pathLines = turnBoardPairs(turn).map((pair, index) => ({
      id: `path-${index}-${pair.from}-${pair.to}`,
      from: pair.from,
      to: pair.to,
      ready: true,
      kind: 'path',
      temporary: isTemporaryBoardPair(pair.from, pair.to),
      arrow: true,
      hot: true,
      points: routeBoardPair(pair.from, pair.to),
    }));
    const pathKeys = new Set(pathLines.map((line) => pairKey(line.from, line.to)));
    lines = [
      ...main.filter((line) => !pathKeys.has(pairKey(line.from, line.to))),
      ...pathLines,
    ];
  }

  const neighbors = focusCode ? neighborCodes(focusCode, lines) : null;

  return {
    viewX: BOARD_VIEW_X,
    viewY: BOARD_VIEW_Y,
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    labels: BOARD_ROW_LABELS.map((item) => ({
      text: item.text,
      x: BOARD_LABEL_X,
      y: BOARD_ROWS[item.row] + BOARD_NODE_H / 2,
    })),
    nodes: nodes.map((node) => ({
      ...node,
      dim: Boolean(neighbors) && !neighbors.has(node.code),
    })),
    client: {
      ...client,
      dim: Boolean(neighbors) && !neighbors.has(CLIENT_CODE),
    },
    lines,
    boxes,
    codes: path,
    pathPairs,
    focusCode: focusCode || null,
  };
}

export function boardPolylineAttr(points) {
  return (Array.isArray(points) ? points : []).map((item) => `${item.x},${item.y}`).join(' ');
}

function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function moveToward(from, to, amount) {
  const length = dist(from, to);
  if (!length) return { x: from.x, y: from.y };
  const t = Math.min(1, amount / length);
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
  };
}

export function shortenPolylineEnd(points, amount) {
  const list = simplifyPolyline(points);
  if (list.length < 2 || amount <= 0) return list;
  const next = list.map((item) => ({ x: item.x, y: item.y }));
  let left = amount;
  while (next.length >= 2 && left > 0) {
    const end = next[next.length - 1];
    const prev = next[next.length - 2];
    const length = dist(prev, end);
    if (length <= left + 0.01) {
      left -= length;
      next.pop();
      continue;
    }
    next[next.length - 1] = moveToward(end, prev, left);
    left = 0;
  }
  return next;
}

export function roundedPolylinePath(points, radius = BOARD_CORNER) {
  const list = simplifyPolyline(points);
  if (list.length < 2) return '';
  if (list.length === 2) {
    return `M ${list[0].x} ${list[0].y} L ${list[1].x} ${list[1].y}`;
  }
  let d = `M ${list[0].x} ${list[0].y}`;
  for (let i = 1; i < list.length - 1; i += 1) {
    const prev = list[i - 1];
    const curr = list[i];
    const next = list[i + 1];
    const inLen = dist(prev, curr);
    const outLen = dist(curr, next);
    const r = Math.min(radius, inLen / 2, outLen / 2);
    const start = moveToward(curr, prev, r);
    const end = moveToward(curr, next, r);
    d += ` L ${start.x} ${start.y} Q ${curr.x} ${curr.y} ${end.x} ${end.y}`;
  }
  const last = list[list.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

export function arrowHead(points, size = BOARD_ARROW) {
  const list = simplifyPolyline(points);
  if (list.length < 2) return null;
  const tip = list[list.length - 1];
  const prev = list[list.length - 2];
  const length = dist(prev, tip) || 1;
  const ux = (tip.x - prev.x) / length;
  const uy = (tip.y - prev.y) / length;
  const base = { x: tip.x - ux * size, y: tip.y - uy * size };
  const px = -uy * (size / 2);
  const py = ux * (size / 2);
  return {
    tip,
    base,
    points: [
      tip,
      { x: base.x + px, y: base.y + py },
      { x: base.x - px, y: base.y - py },
    ],
  };
}

export function lineDrawOrder(kind) {
  if (kind === 'pending') return 0;
  if (kind === 'ready') return 1;
  return 2;
}

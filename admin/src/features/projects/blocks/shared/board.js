import { blockStepInTurn, turnSteps } from '../../model/pult.js';
import { wrapCaption } from './diagram.js';
import { PULT_LINKS } from './links.js';

export const BOARD_WIDTH = 680;
export const BOARD_HEIGHT = 430;
export const BOARD_NODE_W = 108;
export const BOARD_NODE_H = 48;
export const BOARD_COLS = [130, 266, 402, 538];
export const BOARD_ROWS = [30, 120, 210, 300];
export const BOARD_LABEL_X = 20;

const COL_GAPS = [114, 252, 388, 524, 663];
const ROW_GAPS = [15, 99, 189, 279, 400];
const CAPTION_FIT = 14;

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

export const MAIN_BOARD_LINKS = [
  ['CL-1', 'AI-1'],
  ['AI-1', 'AI-2'],
  ['AI-2', 'AI-3'],
  ['AI-1', 'DM-1'],
  ['AI-3', 'DM-1'],
  ['DM-1', 'DM-2'],
  ['DM-2', 'NP-1'],
  ['NP-1', 'DM-3'],
  ['DM-3', 'ST-1'],
  ['DM-3', 'DM-5'],
  ['ST-1', 'ST-2'],
  ['ST-2', 'SC-1'],
  ['ST-2', 'DM-4'],
  ['DM-4', 'DM-5'],
];

const LAYOUT_BY_CODE = new Map(BOARD_LAYOUT.map((item) => [item.code, item]));

function pairKey(from, to) {
  return `${from}>${to}`;
}

const MAIN_PAIR_SET = new Set(MAIN_BOARD_LINKS.map(([from, to]) => pairKey(from, to)));
const BOARD_LINK_SET = new Set(
  PULT_LINKS
    .filter((link) => LAYOUT_BY_CODE.has(link.from) && LAYOUT_BY_CODE.has(link.to))
    .map((link) => pairKey(link.from, link.to)),
);

export function isBoardCode(code) {
  return LAYOUT_BY_CODE.has(code);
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

export function boardNodeBox(code) {
  const place = LAYOUT_BY_CODE.get(code);
  if (!place) return null;
  return {
    code,
    col: place.col,
    row: place.row,
    x: BOARD_COLS[place.col],
    y: BOARD_ROWS[place.row],
    w: BOARD_NODE_W,
    h: BOARD_NODE_H,
  };
}

export function allBoardBoxes() {
  return BOARD_LAYOUT.map((item) => boardNodeBox(item.code));
}

function portsOf(box) {
  return {
    left: { x: box.x, y: box.y + box.h / 2 },
    right: { x: box.x + box.w, y: box.y + box.h / 2 },
    top: { x: box.x + box.w / 2, y: box.y },
    bottom: { x: box.x + box.w / 2, y: box.y + box.h },
  };
}

function cx(box) {
  return box.x + box.w / 2;
}

function cy(box) {
  return box.y + box.h / 2;
}

function corridorAbove(box) {
  return ROW_GAPS[box.row];
}

function corridorBelow(box) {
  return ROW_GAPS[box.row + 1];
}

function corridorLeft(box) {
  return COL_GAPS[box.col];
}

function corridorRight(box) {
  return COL_GAPS[box.col + 1];
}

function point(x, y) {
  return { x, y };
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

function mainRoute(from, to) {
  const a = boardNodeBox(from);
  const b = boardNodeBox(to);
  if (!a || !b) return [];
  const ap = portsOf(a);
  const bp = portsOf(b);
  const key = pairKey(from, to);

  if (key === 'AI-1>DM-1' || key === 'AI-3>DM-1') {
    const gap = corridorBelow(a);
    return simplifyPolyline([ap.bottom, point(cx(a), gap), point(cx(b), gap), bp.top]);
  }
  if (key === 'DM-3>ST-1') {
    const gap = corridorBelow(a);
    return simplifyPolyline([ap.bottom, point(cx(a), gap), point(cx(b), gap), bp.top]);
  }
  if (key === 'DM-3>DM-5') {
    const right = corridorRight(a);
    const gap = corridorAbove(b);
    return simplifyPolyline([
      ap.right,
      point(right, cy(a)),
      point(right, gap),
      point(cx(b), gap),
      bp.top,
    ]);
  }
  if (a.row === b.row && Math.abs(a.col - b.col) === 1) {
    return a.col < b.col
      ? simplifyPolyline([ap.right, bp.left])
      : simplifyPolyline([ap.left, bp.right]);
  }
  if (a.col === b.col && Math.abs(a.row - b.row) === 1) {
    return a.row < b.row
      ? simplifyPolyline([ap.bottom, bp.top])
      : simplifyPolyline([ap.top, bp.bottom]);
  }
  return [];
}

function candidateRoutes(fromBox, toBox) {
  const ap = portsOf(fromBox);
  const bp = portsOf(toBox);
  const routes = [];

  if (fromBox.row === toBox.row) {
    routes.push(fromBox.col < toBox.col ? [ap.right, bp.left] : [ap.left, bp.right]);
  }
  if (fromBox.col === toBox.col) {
    routes.push(fromBox.row < toBox.row ? [ap.bottom, bp.top] : [ap.top, bp.bottom]);
  }

  const fromYs = [corridorAbove(fromBox), corridorBelow(fromBox)];
  const toYs = [corridorAbove(toBox), corridorBelow(toBox)];
  const fromXs = [corridorLeft(fromBox), corridorRight(fromBox)];
  const toXs = [corridorLeft(toBox), corridorRight(toBox)];

  for (const y of [...fromYs, ...toYs, ...ROW_GAPS]) {
    const start = y <= fromBox.y ? ap.top : ap.bottom;
    const end = y <= toBox.y ? bp.top : bp.bottom;
    routes.push([start, point(cx(fromBox), y), point(cx(toBox), y), end]);
  }

  for (const x of [...fromXs, ...toXs, ...COL_GAPS]) {
    const start = x <= fromBox.x ? ap.left : ap.right;
    const end = x <= toBox.x ? bp.left : bp.right;
    routes.push([start, point(x, cy(fromBox)), point(x, cy(toBox)), end]);
  }

  for (const y1 of fromYs) {
    const start = y1 <= fromBox.y ? ap.top : ap.bottom;
    for (const x of COL_GAPS) {
      for (const y2 of toYs) {
        const end = y2 <= toBox.y ? bp.top : bp.bottom;
        routes.push([
          start,
          point(cx(fromBox), y1),
          point(x, y1),
          point(x, y2),
          point(cx(toBox), y2),
          end,
        ]);
      }
    }
  }

  for (const x1 of fromXs) {
    const start = x1 <= fromBox.x ? ap.left : ap.right;
    for (const y of ROW_GAPS) {
      for (const x2 of toXs) {
        const end = x2 <= toBox.x ? bp.left : bp.right;
        routes.push([
          start,
          point(x1, cy(fromBox)),
          point(x1, y),
          point(x2, y),
          point(x2, cy(toBox)),
          end,
        ]);
      }
    }
  }

  return routes.map((route) => simplifyPolyline(route)).filter((route) => route.length >= 2);
}

export function routeBoardPair(from, to, nodes = allBoardBoxes()) {
  if (!isBoardCode(from) || !isBoardCode(to) || from === to) return [];
  if (isMainBoardPair(from, to)) return mainRoute(from, to);

  const fromBox = boardNodeBox(from);
  const toBox = boardNodeBox(to);
  const others = (Array.isArray(nodes) ? nodes : allBoardBoxes())
    .filter((node) => node.code !== from && node.code !== to);
  const valid = candidateRoutes(fromBox, toBox)
    .filter((route) => !polylineHitsNodes(route, others));
  if (!valid.length) return [];
  valid.sort((left, right) => {
    const bends = (left.length - right.length);
    if (bends) return bends;
    return polylineLength(left) - polylineLength(right);
  });
  return valid[0];
}

export function turnBoardCodes(turn) {
  const codes = [];
  for (const step of turnSteps(turn)) {
    if (!isBoardCode(step?.id)) continue;
    if (codes[codes.length - 1] === step.id) continue;
    codes.push(step.id);
  }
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

function blockMap(blocks) {
  return new Map((Array.isArray(blocks) ? blocks : []).map((block) => [block.code, block]));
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

export function buildBoardDiagram({ blocks, turn, questions } = {}) {
  const byCode = blockMap(blocks);
  const involved = new Set();
  const failed = new Set();
  for (const step of turnSteps(turn)) {
    if (!isBoardCode(step?.id)) continue;
    involved.add(step.id);
    if (step.error) failed.add(step.id);
  }

  const nodes = BOARD_LAYOUT.map((place) => {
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

  const boxes = nodes.map((node) => ({
    code: node.code,
    x: node.x,
    y: node.y,
    w: node.w,
    h: node.h,
  }));

  const main = MAIN_BOARD_LINKS.map(([from, to]) => ({
    id: `main-${from}-${to}`,
    from,
    to,
    kind: 'main',
    temporary: false,
    points: routeBoardPair(from, to, boxes),
  }));

  const path = turnBoardPairs(turn).map((pair, index) => ({
    id: `path-${index}-${pair.from}-${pair.to}`,
    from: pair.from,
    to: pair.to,
    kind: 'path',
    temporary: isTemporaryBoardPair(pair.from, pair.to),
    points: routeBoardPair(pair.from, pair.to, boxes),
  }));

  return {
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    labels: BOARD_ROW_LABELS.map((item) => ({
      text: item.text,
      x: BOARD_LABEL_X,
      y: BOARD_ROWS[item.row] + BOARD_NODE_H / 2,
    })),
    clientLabel: {
      text: 'клиенту',
      x: BOARD_COLS[3] + BOARD_NODE_W / 2,
      y: BOARD_ROWS[3] + BOARD_NODE_H + 18,
    },
    nodes,
    main,
    path,
    codes: turnBoardCodes(turn),
  };
}

export function boardPolylineAttr(points) {
  return (Array.isArray(points) ? points : []).map((item) => `${item.x},${item.y}`).join(' ');
}

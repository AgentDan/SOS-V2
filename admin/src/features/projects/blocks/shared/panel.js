import { isCutField } from '../../model/turns.js';
import { CLIENT_IN_LINK, HUB_LINKS } from './links.js';
import { CLIENT_CODE, isTemporaryBoardPair, turnBoardCodes } from './board.js';

export const PANEL_CLIENT_IN = 'клиент';
export const PANEL_CLIENT_OUT = 'экран';

function pairKey(from, to) {
  return `${from}>${to}`;
}

function groupByNeighbor(links, side) {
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

function addTemporary(groups, from, to, side) {
  const neighbor = side === 'in' ? from : to;
  if (!neighbor || groups.some((group) => group.code === neighbor)) return groups;
  return [...groups, {
    code: neighbor,
    temporary: true,
    links: [{
      id: `TEMP-${from}-${to}`,
      from,
      to,
      what: 'временный путь',
      caption: 'временный путь',
      ready: false,
    }],
  }];
}

function captionOf(group) {
  if (group.temporary) return 'временный путь';
  return group.links[0]?.caption || group.links[0]?.what || '';
}

function titleOf(group) {
  if (group.temporary) return 'временный путь';
  return group.links.map((link) => link.what).filter(Boolean).join('\n');
}

export function neighborLabel(code, side) {
  if (code === CLIENT_CODE) return side === 'in' ? PANEL_CLIENT_IN : PANEL_CLIENT_OUT;
  return code;
}

export function blockPanelNeighbors(code, turn, links = HUB_LINKS) {
  const list = Array.isArray(links) ? links : [];
  let incoming = groupByNeighbor(list.filter((link) => link.to === code), 'in');
  let outgoing = groupByNeighbor(list.filter((link) => link.from === code), 'out');

  if (code === 'CL-1' && !incoming.some((group) => group.code === CLIENT_CODE)) {
    incoming = [{
      code: CLIENT_CODE,
      temporary: false,
      links: [CLIENT_IN_LINK],
    }, ...incoming];
  }

  const path = turnBoardCodes(turn);
  const index = path.findIndex((item) => item === code);
  if (index >= 0) {
    const from = index === 0 ? CLIENT_CODE : path[index - 1];
    const to = index === path.length - 1 ? null : path[index + 1];
    if (from && isTemporaryBoardPair(from, code)) incoming = addTemporary(incoming, from, code, 'in');
    if (to && isTemporaryBoardPair(code, to)) outgoing = addTemporary(outgoing, code, to, 'out');
    if (from && !incoming.some((group) => group.code === from) && from !== code) {
      incoming = addTemporary(incoming, from, code, 'in');
    }
    if (to && !outgoing.some((group) => group.code === to) && to !== code) {
      outgoing = addTemporary(outgoing, code, to, 'out');
    }
  }

  const pathPairs = new Set();
  for (let i = 1; i < path.length; i += 1) pathPairs.add(pairKey(path[i - 1], path[i]));

  function decorate(group, side) {
    const from = side === 'in' ? group.code : code;
    const to = side === 'in' ? code : group.code;
    return {
      code: group.code,
      label: neighborLabel(group.code, side),
      caption: captionOf(group),
      title: titleOf(group),
      ready: group.temporary ? false : group.links.some((link) => link.ready === true),
      pending: group.temporary ? false : group.links.every((link) => link.ready !== true),
      temporary: group.temporary === true,
      hot: pathPairs.has(pairKey(from, to)),
      from,
      to,
    };
  }

  return {
    incoming: incoming.map((group) => decorate(group, 'in')),
    outgoing: outgoing.map((group) => decorate(group, 'out')),
  };
}

function shortValue(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) return String(value.length);
  if (isCutField(value)) return 'cut';
  if (typeof value === 'object') return String(Object.keys(value).length);
  return String(value);
}

export function summarizeIoFields(value, limit = 2) {
  const max = Number.isInteger(limit) && limit > 0 ? limit : 2;
  if (value == null) return { lines: [], extra: 0 };
  if (isCutField(value)) {
    return { lines: ['cut: too large'], extra: 0 };
  }
  if (typeof value !== 'object' || Array.isArray(value)) {
    return { lines: [`value: ${shortValue(value)}`], extra: 0 };
  }
  const keys = Object.keys(value);
  const lines = keys.slice(0, max).map((key) => `${key}: ${shortValue(value[key])}`);
  return { lines, extra: Math.max(0, keys.length - max) };
}

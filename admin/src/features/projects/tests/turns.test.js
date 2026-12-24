import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatStepCount,
  formatTurnMs,
  formatTurnTime,
  isCutField,
  mergeTurnPages,
  shortClientId,
} from '../model/turns.js';

describe('turns formatting', () => {
  it('formats time, a short client id, step count and duration', () => {
    const label = formatTurnTime('2026-12-20T12:05:00.000Z');
    assert.match(label, /2026/);
    assert.match(label, /\d{2}:\d{2}$/);
    assert.equal(formatTurnTime('not-a-date'), '');
    assert.equal(shortClientId('abcdef123'), 'abcdef');
    assert.equal(shortClientId(''), '');
    assert.equal(formatStepCount(4), '4 steps');
    assert.equal(formatTurnMs(18.4), '18 ms');
  });

  it('detects a cut field and appends the next page', () => {
    assert.equal(isCutField({ _cut: true, preview: '{' }), true);
    assert.equal(isCutField({ text: 'ok' }), false);
    const merged = mergeTurnPages(
      [{ id: '2', packetType: 'text' }],
      { turns: [{ id: '1', packetType: 'open' }], hasMore: false },
    );
    assert.deepEqual(merged.turns.map((item) => item.packetType), ['text', 'open']);
    assert.equal(merged.hasMore, false);
  });
});

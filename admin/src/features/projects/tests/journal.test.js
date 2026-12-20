import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatJournalTime, mergeJournalPages } from '../model/journal.js';

describe('journal time', () => {
  it('formats a stored time and returns empty text for a bad value', () => {
    const label = formatJournalTime('2026-12-20T12:05:00.000Z');
    assert.match(label, /2026/);
    assert.match(label, /\d{2}:\d{2}$/);
    assert.equal(formatJournalTime('not-a-date'), '');
  });
});

describe('journal pages', () => {
  it('appends the next page and keeps hasMore from that page', () => {
    const first = [{ id: '1', summary: 'Third' }, { id: '2', summary: 'Second' }];
    const merged = mergeJournalPages(first, {
      entries: [{ id: '3', summary: 'First' }],
      hasMore: false,
    });
    assert.deepEqual(merged.entries.map((entry) => entry.summary), ['Third', 'Second', 'First']);
    assert.equal(merged.hasMore, false);

    const more = mergeJournalPages(first, { entries: [{ id: '3', summary: 'First' }], hasMore: true });
    assert.equal(more.hasMore, true);
    assert.deepEqual(mergeJournalPages(null, null), { entries: [], hasMore: false });
  });
});

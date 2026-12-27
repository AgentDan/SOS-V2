import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatJournalTime,
  inputLabel,
  mergeJournalPages,
  resultLabel,
  understoodLabel,
} from '../model/journal.js';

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
    const first = [{ id: '1', login: 'ann' }, { id: '2', login: 'bob' }];
    const merged = mergeJournalPages(first, {
      conversations: [{ id: '3', login: 'cara' }],
      hasMore: false,
    });
    assert.deepEqual(merged.conversations.map((entry) => entry.login), ['ann', 'bob', 'cara']);
    assert.equal(merged.hasMore, false);

    const more = mergeJournalPages(first, { conversations: [{ id: '3', login: 'cara' }], hasMore: true });
    assert.equal(more.hasMore, true);
    assert.deepEqual(mergeJournalPages(null, null), { conversations: [], hasMore: false });
  });
});

describe('journal labels', () => {
  it('maps conversation status and turn fields to English labels', () => {
    assert.equal(resultLabel('active'), 'In progress');
    assert.equal(resultLabel('finished'), 'Finished');
    assert.equal(resultLabel('restarted'), 'Restarted');
    assert.equal(resultLabel('abandoned'), 'Abandoned');
    assert.equal(understoodLabel(true), 'Understood');
    assert.equal(understoodLabel(false), 'Not understood');
    assert.equal(understoodLabel(null), 'Waiting');
    assert.equal(inputLabel('button'), 'button');
    assert.equal(inputLabel('text'), 'text');
    assert.equal(inputLabel(null), '');
  });
});

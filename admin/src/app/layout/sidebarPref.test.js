import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SIDEBAR_PREF_KEY, readSidebarCollapsed, writeSidebarCollapsed } from './sidebarPref.js';

function withStorage(store, fn) {
  const previous = globalThis.localStorage;
  globalThis.localStorage = store;
  try {
    fn();
  } finally {
    globalThis.localStorage = previous;
  }
}

describe('sidebar preference', () => {
  it('starts collapsed when nothing is saved', () => {
    withStorage({
      getItem() { return null; },
      setItem() {},
    }, () => {
      assert.equal(readSidebarCollapsed(), true);
    });
  });

  it('reads a saved expanded or collapsed choice', () => {
    const data = { [SIDEBAR_PREF_KEY]: '0' };
    withStorage({
      getItem(key) { return data[key] ?? null; },
      setItem(key, value) { data[key] = value; },
    }, () => {
      assert.equal(readSidebarCollapsed(), false);
      writeSidebarCollapsed(true);
      assert.equal(data[SIDEBAR_PREF_KEY], '1');
      assert.equal(readSidebarCollapsed(), true);
      writeSidebarCollapsed(false);
      assert.equal(data[SIDEBAR_PREF_KEY], '0');
      assert.equal(readSidebarCollapsed(), false);
    });
  });

  it('keeps the default when storage throws', () => {
    withStorage({
      getItem() { throw new Error('blocked'); },
      setItem() { throw new Error('blocked'); },
    }, () => {
      assert.equal(readSidebarCollapsed(), true);
      writeSidebarCollapsed(false);
    });
  });
});

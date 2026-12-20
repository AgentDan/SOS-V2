import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { diffItems } from './items.js';

describe('diffItems', () => {
  it('returns empty changes for two empty lists', () => {
    assert.deepEqual(diffItems([], []), { remove: [], add: [] });
  });

  it('adds items that are not shown yet', () => {
    assert.deepEqual(
      diffItems([], [{ key: 'Q-01', productId: 'desk-a' }]),
      { remove: [], add: [{ key: 'Q-01', productId: 'desk-a' }] },
    );
  });

  it('removes items that are no longer wanted', () => {
    assert.deepEqual(
      diffItems([{ key: 'Q-01', productId: 'desk-a' }], []),
      { remove: ['Q-01'], add: [] },
    );
  });

  it('replaces a product under the same key', () => {
    assert.deepEqual(
      diffItems(
        [{ key: 'Q-01', productId: 'desk-a' }],
        [{ key: 'Q-01', productId: 'desk-b' }],
      ),
      { remove: ['Q-01'], add: [{ key: 'Q-01', productId: 'desk-b' }] },
    );
  });

  it('returns no changes when the shown items already match', () => {
    assert.deepEqual(
      diffItems(
        [{ key: 'Q-01', productId: 'desk-a' }, { key: 'Q-02', productId: 'chair-a' }],
        [{ key: 'Q-01', productId: 'desk-a' }, { key: 'Q-02', productId: 'chair-a' }],
      ),
      { remove: [], add: [] },
    );
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../shared/scene.js';

describe('buildScene', () => {
  it('returns an empty list for no answers', () => {
    assert.deepEqual(buildScene([]), []);
    assert.deepEqual(buildScene(null), []);
  });

  it('returns one item for a single product answer', () => {
    assert.deepEqual(buildScene([
      { questionId: 'Q-01', answerId: 'a1', label: 'Straight', at: 't', productId: 'desk-a' },
    ]), [{ key: 'Q-01', productId: 'desk-a' }]);
  });

  it('keeps the last answer when the same question is answered twice', () => {
    assert.deepEqual(buildScene([
      { questionId: 'Q-01', answerId: 'a1', label: 'Straight', at: 't1', productId: 'desk-a' },
      { questionId: 'Q-01', answerId: 'a2', label: 'Corner', at: 't2', productId: 'desk-b' },
    ]), [{ key: 'Q-01', productId: 'desk-b' }]);
  });

  it('orders items by the first appearance of each question', () => {
    assert.deepEqual(buildScene([
      { questionId: 'Q-02', answerId: 'b1', label: 'Chair', at: 't1', productId: 'chair-a' },
      { questionId: 'Q-01', answerId: 'a1', label: 'Straight', at: 't2', productId: 'desk-a' },
      { questionId: 'Q-02', answerId: 'b2', label: 'Sofa', at: 't3', productId: 'chair-b' },
    ]), [
      { key: 'Q-02', productId: 'chair-b' },
      { key: 'Q-01', productId: 'desk-a' },
    ]);
  });

  it('skips answers without a productId', () => {
    assert.deepEqual(buildScene([
      { questionId: 'Q-01', answerId: 'a1', label: 'Skip', at: 't1', productId: null },
      { questionId: 'Q-02', answerId: 'a2', label: 'Straight', at: 't2', productId: 'desk-a' },
      { questionId: 'Q-03', answerId: 'a3', label: 'Empty', at: 't3', productId: '' },
    ]), [{ key: 'Q-02', productId: 'desk-a' }]);
  });
});

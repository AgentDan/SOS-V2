import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildAnswer, moveUp, toggleChip } from './forms.js';

const forms = [
  ['buttons', 'opt-a'],
  ['slider', 24],
  ['catalog', 'desk-oak'],
  ['compare', 'chair-soft'],
  ['styles', 'style-light'],
  ['chips', ['chip-table', 'chip-light']],
  ['scale', 4],
  ['rank', ['rank-comfort', 'rank-price', 'rank-look']],
  ['show', 'yes'],
];

describe('form helpers', () => {
  it('toggles a chip on and off', () => {
    assert.deepEqual(toggleChip([], 'a'), ['a']);
    assert.deepEqual(toggleChip(['a'], 'b'), ['a', 'b']);
    assert.deepEqual(toggleChip(['a', 'b'], 'a'), ['b']);
  });

  it('moves an item one place up and keeps the first item first', () => {
    assert.deepEqual(moveUp(['a', 'b', 'c'], 'a'), ['a', 'b', 'c']);
    assert.deepEqual(moveUp(['a', 'b', 'c'], 'b'), ['b', 'a', 'c']);
    assert.deepEqual(moveUp(['a', 'b', 'c'], 'c'), ['a', 'c', 'b']);
  });

  it('builds a form answer for every form', () => {
    for (const [form, value] of forms) {
      const question = { id: `q-${form}`, form, text: form };
      assert.deepEqual(buildAnswer(question, value), {
        type: 'form',
        questionId: `q-${form}`,
        form,
        value,
      });
    }
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { typeNameError } from '../model/types.js';

describe('type name', () => {
  it('requires a name of at most 40 characters', () => {
    assert.equal(typeNameError(''), 'Type name is required');
    assert.equal(typeNameError('  '), 'Type name is required');
    assert.equal(typeNameError('Desk'), '');
    assert.equal(typeNameError('x'.repeat(41)), 'Type name must be 40 characters or fewer');
  });

  it('uses the same name check when renaming a type', () => {
    assert.equal(typeNameError('Tabletops'), '');
    assert.equal(typeNameError(''), 'Type name is required');
    assert.equal(typeNameError('  '), 'Type name is required');
    assert.equal(typeNameError('x'.repeat(41)), 'Type name must be 40 characters or fewer');
  });
});

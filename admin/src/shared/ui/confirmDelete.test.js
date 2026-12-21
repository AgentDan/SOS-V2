import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { deleteConfirmEnabled } from './confirmDelete.js';

describe('delete confirmation', () => {
  it('enables delete only when the typed text equals the expected value exactly', () => {
    assert.equal(deleteConfirmEnabled('DESK-1', 'DESK-1'), true);
    assert.equal(deleteConfirmEnabled('desk-1', 'DESK-1'), false);
    assert.equal(deleteConfirmEnabled('DESK-1 ', 'DESK-1'), false);
    assert.equal(deleteConfirmEnabled('DESK', 'DESK-1'), false);
    assert.equal(deleteConfirmEnabled('', 'DESK-1'), false);
    assert.equal(deleteConfirmEnabled('Q-01', ''), false);
  });
});

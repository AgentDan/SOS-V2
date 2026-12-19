import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hasPermission, permissionsFor } from './rights.js';

const STAFF = ['projects', 'users', 'ai'];

describe('role rights', () => {
  it('gives Dev and Admin the same permissions', () => {
    // temporary: delete this test when roles are split
    assert.deepEqual([...permissionsFor('dev')].sort(), [...permissionsFor('admin')].sort());
    assert.deepEqual([...permissionsFor('dev')].sort(), [...STAFF].sort());
  });

  it('gives Client none of the staff permissions', () => {
    assert.deepEqual(permissionsFor('client'), []);
    for (const permission of STAFF) {
      assert.equal(hasPermission('client', permission), false);
    }
  });

  it('returns false for an unknown role or permission', () => {
    assert.equal(hasPermission('owner', 'users'), false);
    assert.equal(hasPermission('dev', 'users:manage'), false);
    assert.deepEqual(permissionsFor('owner'), []);
  });

  it('has no permissions other than the three section rights', () => {
    const allowed = new Set(STAFF);
    const all = new Set([
      ...permissionsFor('dev'),
      ...permissionsFor('admin'),
      ...permissionsFor('client'),
    ]);
    for (const permission of all) {
      assert.equal(allowed.has(permission), true, permission);
    }
    assert.equal(all.size, STAFF.length);
  });
});

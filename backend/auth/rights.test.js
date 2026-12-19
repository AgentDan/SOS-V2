import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hasPermission, permissionsFor } from './rights.js';

const STAFF = [
  'users:manage',
  'projects:manage',
  'catalog:manage',
  'publish:view',
  'ai:manage',
  'clientData:read',
];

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

  it('lets Dev and Admin read client data and grants nobody a client-data write permission', () => {
    assert.equal(hasPermission('dev', 'clientData:read'), true);
    assert.equal(hasPermission('admin', 'clientData:read'), true);
    const all = new Set([
      ...permissionsFor('dev'),
      ...permissionsFor('admin'),
      ...permissionsFor('client'),
    ]);
    for (const permission of all) {
      assert.equal(permission === 'clientData:write' || /clientData:.*write/.test(permission), false);
    }
    assert.equal(hasPermission('dev', 'clientData:write'), false);
    assert.equal(hasPermission('admin', 'clientData:write'), false);
  });

  it('returns false for an unknown role or permission', () => {
    assert.equal(hasPermission('owner', 'users:manage'), false);
    assert.equal(hasPermission('dev', 'users:delete'), false);
    assert.deepEqual(permissionsFor('owner'), []);
  });
});

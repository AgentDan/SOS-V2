import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  creatableTypes,
  deleteBlock,
  deleteConfirmEnabled,
  disableBlock,
  generatePassword,
} from './model.js';

const staffPermissions = ['projects', 'users', 'ai'];

const users = [
  { id: '1', login: 'danil', type: 'dev', active: true },
  { id: '2', login: 'anna', type: 'admin', active: true },
  { id: '3', login: 'shop-01', type: 'client', active: true },
  { id: '4', login: 'other-dev', type: 'dev', active: true },
];

describe('users permission mirror', () => {
  it('lets a Dev disable and delete other accounts, but not their own', () => {
    const actor = { login: 'danil', role: 'dev', permissions: staffPermissions };
    assert.equal(disableBlock(actor, users[2], users).blocked, false);
    assert.equal(deleteBlock(actor, users[2], users).blocked, false);
    assert.equal(disableBlock(actor, users[0], users).blocked, true);
    assert.equal(deleteBlock(actor, users[0], users).blocked, true);
    assert.match(deleteBlock(actor, users[0], users).reason, /own account/);
  });

  it('blocks disable and delete of the last active Dev', () => {
    const onlyOneDev = [
      { id: '1', login: 'danil', type: 'dev', active: true },
      { id: '4', login: 'other-dev', type: 'dev', active: false },
      { id: '2', login: 'anna', type: 'admin', active: true },
    ];
    const actor = { login: 'anna', role: 'dev', permissions: staffPermissions };
    const last = onlyOneDev[0];
    assert.equal(disableBlock(actor, last, onlyOneDev).blocked, true);
    assert.equal(deleteBlock(actor, last, onlyOneDev).blocked, true);
    assert.match(deleteBlock(actor, last, onlyOneDev).reason, /last active Dev/);
  });

  it('lets anyone with users create Dev, Admin and Client accounts', () => {
    const actor = { login: 'anna', role: 'admin', permissions: staffPermissions };
    assert.equal(disableBlock(actor, users[0], users).blocked, false);
    assert.equal(deleteBlock(actor, users[0], users).blocked, false);
    assert.equal(disableBlock(actor, users[2], users).blocked, false);
    assert.equal(deleteBlock(actor, users[2], users).blocked, false);
    assert.deepEqual(creatableTypes(actor), ['dev', 'admin', 'client']);
    assert.deepEqual(creatableTypes({ login: 'danil', role: 'dev', permissions: staffPermissions }), ['dev', 'admin', 'client']);
    assert.deepEqual(creatableTypes({ login: 'shop-01', role: 'client', permissions: [] }), []);
  });
});

describe('delete confirmation', () => {
  it('enables the delete button only when the typed text equals the login exactly', () => {
    assert.equal(deleteConfirmEnabled('shop-01', 'shop-01'), true);
    assert.equal(deleteConfirmEnabled('Shop-01', 'shop-01'), false);
    assert.equal(deleteConfirmEnabled('shop-01 ', 'shop-01'), false);
    assert.equal(deleteConfirmEnabled('shop-0', 'shop-01'), false);
    assert.equal(deleteConfirmEnabled('', 'shop-01'), false);
  });
});

describe('password generator', () => {
  it('creates a password of at least 12 characters', () => {
    const password = generatePassword();
    assert.ok(password.length >= 12);
  });
});

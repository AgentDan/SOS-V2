import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  creatableTypes,
  deleteBlock,
  deleteConfirmEnabled,
  dialogQuestionLabel,
  dialogStatusLabel,
  disableBlock,
  filterUsers,
  formatDialogDate,
  generatePassword,
  canEditTestFlag,
  isTestClient,
  readUserStatus,
  statusChangeBlock,
  statusCounts,
  statusLabel,
  statusSelectBlock,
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
    assert.equal(statusChangeBlock(actor, last, onlyOneDev, 'archived').blocked, true);
    assert.equal(statusSelectBlock(actor, last, onlyOneDev).blocked, true);
  });

  it('treats Active, Disabled and Archived as the three user statuses', () => {
    assert.equal(readUserStatus({ status: 'archived' }), 'archived');
    assert.equal(readUserStatus({ active: false }), 'disabled');
    assert.equal(readUserStatus({}), 'active');
    assert.equal(statusLabel('archived'), 'Archived');
    assert.equal(statusLabel('disabled'), 'Disabled');
    assert.deepEqual(statusCounts([
      { status: 'active' },
      { status: 'disabled' },
      { status: 'archived' },
      { active: false },
    ]), { all: 4, active: 1, disabled: 2, archived: 1 });
    assert.equal(filterUsers([
      { login: 'one', type: 'client', status: 'active' },
      { login: 'two', type: 'client', status: 'archived' },
    ], { status: 'archived' }).length, 1);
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

describe('test client flag', () => {
  it('marks only a Client with test true, and lets only Dev edit the flag', () => {
    assert.equal(isTestClient({ type: 'client', test: true }), true);
    assert.equal(isTestClient({ type: 'client' }), false);
    assert.equal(isTestClient({ type: 'admin', test: true }), false);
    assert.equal(canEditTestFlag({ role: 'dev' }), true);
    assert.equal(canEditTestFlag({ role: 'admin' }), false);
  });
});

describe('client dialog formatting', () => {
  it('labels dialog status, missing question text and dates', () => {
    assert.equal(dialogStatusLabel('not-started'), 'Not started');
    assert.equal(dialogStatusLabel('in-progress'), 'In progress');
    assert.equal(dialogStatusLabel('done'), 'Done');
    assert.equal(dialogQuestionLabel('Who is it for?', 'Q-01'), 'Who is it for?');
    assert.equal(dialogQuestionLabel(null, 'Q-01'), 'Question Q-01');
    assert.equal(dialogQuestionLabel('', 'Q-02'), 'Question Q-02');
    assert.equal(formatDialogDate(null), 'unknown');
    assert.match(formatDialogDate('2026-03-04T15:06:00.000Z'), /2026/);
  });
});

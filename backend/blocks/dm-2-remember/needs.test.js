import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { listNeedKeys, publicNeeds, readNeeds } from './index.js';

function catchField(fn) {
  try {
    fn();
  } catch (err) {
    return err;
  }
  return null;
}

describe('DM-2 need keys', () => {
  it('lists the questionnaire need keys with types, units and empty catalog fields', () => {
    const keys = listNeedKeys();
    assert.deepEqual(keys.map((item) => item.key), [
      'desk.width',
      'desk.height',
      'desk.standing',
      'desk.growing',
      'desk.custom',
      'monitor',
      'monitor.color',
      'monitor.arm',
      'shelf',
      'priority',
      'budget',
    ]);
    const width = keys.find((item) => item.key === 'desk.width');
    assert.equal(width.label, 'Ширина стола');
    assert.equal(width.unit, 'см');
    assert.equal(width.valueType, 'number');
    assert.equal(width.catalogField, '');
    const standing = keys.find((item) => item.key === 'desk.standing');
    assert.equal(standing.valueType, 'boolean');
    assert.equal(standing.unit, '');
    const priority = keys.find((item) => item.key === 'priority');
    assert.equal(priority.valueType, 'choice');
    assert.deepEqual(priority.options, ['спина', 'порядок', 'цена', 'вид']);
    const budget = keys.find((item) => item.key === 'budget');
    assert.equal(budget.unit, '€');
    keys[0].label = 'changed';
    assert.equal(listNeedKeys()[0].label, 'Ширина стола');
  });
});

describe('DM-2 needs validation', () => {
  it('treats a missing needs list as empty and keeps valid items', () => {
    assert.deepEqual(readNeeds(undefined, 'answers.0'), []);
    assert.deepEqual(readNeeds(null, 'answers.0'), []);
    assert.deepEqual(readNeeds([], 'answers.0'), []);
    assert.deepEqual(readNeeds([
      { key: 'desk.width', op: '>=', value: 140, level: 'high' },
      { key: 'monitor.arm', op: '=', value: 2 },
      { key: 'desk.standing', op: '=', value: true, level: 'medium' },
      { key: 'priority', op: '=', value: 'спина', level: 'low' },
    ], 'answers.0'), [
      { key: 'desk.width', op: '>=', value: 140, level: 'high' },
      { key: 'monitor.arm', op: '=', value: 2, level: 'high' },
      { key: 'desk.standing', op: '=', value: true, level: 'medium' },
      { key: 'priority', op: '=', value: 'спина', level: 'low' },
    ]);
  });

  it('rejects a list that is not an array, an unknown key, a bad value and a repeated key', () => {
    const notList = catchField(() => readNeeds('desk.width', 'answers.0'));
    assert.equal(notList.code, 'FIELD');
    assert.equal(notList.field, 'answers.0.needs');
    assert.equal(notList.message, 'Needs must be a list');

    const unknown = catchField(() => readNeeds([
      { key: 'desk.color', op: '=', value: 1, level: 'high' },
    ], 'answers.1'));
    assert.equal(unknown.field, 'answers.1.needs.0.key');
    assert.equal(unknown.message, 'Need key is not in the list');

    const badNumber = catchField(() => readNeeds([
      { key: 'desk.width', op: '>=', value: 0, level: 'high' },
    ], 'answers.0'));
    assert.equal(badNumber.field, 'answers.0.needs.0.value');
    assert.equal(badNumber.message, 'Need value must be a number greater than 0');

    const badBoolean = catchField(() => readNeeds([
      { key: 'monitor', op: '=', value: 'yes', level: 'high' },
    ], 'answers.0'));
    assert.equal(badBoolean.field, 'answers.0.needs.0.value');
    assert.equal(badBoolean.message, 'Need value must be yes or no');

    const badChoice = catchField(() => readNeeds([
      { key: 'priority', op: '=', value: 'цвет', level: 'high' },
    ], 'answers.0'));
    assert.equal(badChoice.field, 'answers.0.needs.0.value');
    assert.equal(badChoice.message, 'Need value must be one of the listed options');

    const badOp = catchField(() => readNeeds([
      { key: 'monitor', op: '>=', value: true, level: 'high' },
    ], 'answers.0'));
    assert.equal(badOp.field, 'answers.0.needs.0.op');
    assert.equal(badOp.message, 'Need condition must be =');

    const repeated = catchField(() => readNeeds([
      { key: 'budget', op: '<=', value: 400, level: 'high' },
      { key: 'budget', op: '=', value: 300, level: 'medium' },
    ], 'answers.0'));
    assert.equal(repeated.field, 'answers.0.needs.1.key');
    assert.equal(repeated.message, 'This need key is already used in this answer');
  });

  it('returns stored needs as a list and ignores a missing field', () => {
    assert.deepEqual(publicNeeds(undefined), []);
    assert.deepEqual(publicNeeds([
      { key: 'shelf', op: '=', value: false, level: 'high', extra: true },
    ]), [
      { key: 'shelf', op: '=', value: false, level: 'high' },
    ]);
  });
});

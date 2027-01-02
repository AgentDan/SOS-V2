import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  copyNeeds,
  emptyNeed,
  formatNeedLine,
  needErrors,
  needFromKey,
  needsForSave,
} from './needs.js';

const keys = [
  { key: 'desk.width', label: 'Ширина стола', unit: 'см', valueType: 'number', catalogField: '' },
  { key: 'monitor.arm', label: 'Кронштейны', unit: 'шт', valueType: 'number', catalogField: '' },
  { key: 'monitor', label: 'Монитор', unit: '', valueType: 'boolean', catalogField: '' },
  {
    key: 'priority',
    label: 'Что важнее',
    unit: '',
    valueType: 'choice',
    catalogField: '',
    options: ['спина', 'порядок', 'цена', 'вид'],
  },
];

describe('DM-2 admin needs', () => {
  it('formats a need as one line with the key label and unit', () => {
    assert.equal(
      formatNeedLine({ key: 'monitor.arm', op: '=', value: 2, level: 'high' }, keys),
      'Кронштейны = 2 шт · high',
    );
    assert.equal(
      formatNeedLine({ key: 'monitor', op: '=', value: true, level: 'medium' }, keys),
      'Монитор = да · medium',
    );
  });

  it('builds a new need from an unused key and resets the value when the key changes', () => {
    assert.deepEqual(emptyNeed(keys, ['desk.width']), {
      key: 'monitor.arm',
      op: '>=',
      value: '',
      level: 'high',
    });
    assert.deepEqual(
      needFromKey(keys, 'priority', { op: '>=', value: 140, level: 'low' }),
      { key: 'priority', op: '=', value: 'спина', level: 'low' },
    );
  });

  it('reports unknown keys, bad values and repeated keys', () => {
    const errors = needErrors({
      answers: [{
        needs: [
          { key: 'desk.color', op: '=', value: 1, level: 'high' },
          { key: 'desk.width', op: '>=', value: 0, level: 'high' },
          { key: 'desk.width', op: '=', value: 140, level: 'high' },
        ],
      }],
    }, keys);
    assert.equal(errors['answers.0.needs.0.key'], 'Такого ключа нет в списке');
    assert.equal(errors['answers.0.needs.1.value'], 'Значение должно быть числом больше нуля');
    assert.equal(errors['answers.0.needs.2.key'], 'Этот ключ уже указан в этом ответе');
  });

  it('copies stored needs and converts a number string before save', () => {
    assert.deepEqual(copyNeeds(undefined), []);
    assert.deepEqual(needsForSave([
      { key: 'desk.width', op: '>=', value: '140', level: 'high' },
    ], keys), [
      { key: 'desk.width', op: '>=', value: 140, level: 'high' },
    ]);
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decide, validateReply } from './threshold.js';

const bounds = { high: 0.8, medium: 0.5 };

describe('decide', () => {
  it('accepts at the high boundary, confirms at the medium boundary, and shows buttons below it', () => {
    assert.equal(decide({ outcome: 'option', confidence: 0.8 }, bounds), 'accept');
    assert.equal(decide({ outcome: 'option', confidence: 1 }, bounds), 'accept');
    assert.equal(decide({ outcome: 'option', confidence: 0.799 }, bounds), 'confirm');
    assert.equal(decide({ outcome: 'number', confidence: 0.5 }, bounds), 'confirm');
    assert.equal(decide({ outcome: 'number', confidence: 0.499 }, bounds), 'buttons');
    assert.equal(decide({ outcome: 'question', confidence: 0 }, bounds), 'buttons');
  });

  it('always shows buttons for unclear, even when confidence is high', () => {
    assert.equal(decide({ outcome: 'unclear', confidence: 1 }, bounds), 'buttons');
    assert.equal(decide({ outcome: 'unclear', confidence: 0.8 }, bounds), 'buttons');
  });
});

describe('validateReply', () => {
  it('keeps a reply that matches the closed outcomes', () => {
    assert.deepEqual(validateReply({
      outcome: 'option',
      optionIndex: 2,
      number: 9,
      commandAction: 'add',
      commandObject: 'extra',
      confidence: 0.91,
    }, 3), {
      outcome: 'option',
      optionIndex: 2,
      number: null,
      commandAction: null,
      commandObject: null,
      confidence: 0.91,
    });
    assert.equal(validateReply({
      outcome: 'number',
      optionIndex: null,
      number: 3,
      commandAction: null,
      commandObject: null,
      confidence: 0.6,
    }, 0).number, 3);
    assert.equal(validateReply({
      outcome: 'command',
      optionIndex: null,
      number: null,
      commandAction: 'move',
      commandObject: '  desk  ',
      confidence: 0.7,
    }, 0).commandObject, 'desk');
  });

  it('turns a bad or incomplete reply into unclear with confidence 0', () => {
    const cases = [
      [{ outcome: 'guess', confidence: 0.9 }, 3],
      [{ outcome: 'option', optionIndex: 0, confidence: 0.9 }, 3],
      [{ outcome: 'option', optionIndex: 4, confidence: 0.9 }, 3],
      [{ outcome: 'option', optionIndex: 1.5, confidence: 0.9 }, 3],
      [{ outcome: 'number', number: '3', confidence: 0.9 }, 0],
      [{ outcome: 'number', number: Number.POSITIVE_INFINITY, confidence: 0.9 }, 0],
      [{ outcome: 'command', commandAction: 'add', commandObject: '', confidence: 0.9 }, 0],
      [{ outcome: 'command', commandAction: 'add', commandObject: null, confidence: 0.9 }, 0],
      [{ outcome: 'command', commandAction: 'paint', commandObject: 'desk', confidence: 0.9 }, 0],
      [{ outcome: 'option', optionIndex: 1, confidence: 1.1 }, 1],
      [{ outcome: 'option', optionIndex: 1, confidence: -0.1 }, 1],
      [{ outcome: 'option', optionIndex: 1, confidence: '0.9' }, 1],
      [{ outcome: 'question' }, 0],
      [{}, 2],
      [null, 2],
    ];
    for (const [reply, count] of cases) {
      assert.deepEqual(validateReply(reply, count), {
        outcome: 'unclear',
        optionIndex: null,
        number: null,
        commandAction: null,
        commandObject: null,
        confidence: 0,
      });
    }
  });
});

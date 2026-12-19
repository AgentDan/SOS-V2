import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dialogueSample } from '../model/dialogueSample.js';

describe('dialogue sample', () => {
  it('has 21 unique question ids in phases of 6, 14 and 1', () => {
    const ids = dialogueSample.questions.map((question) => question.id);
    assert.equal(ids.length, 21);
    assert.equal(new Set(ids).size, 21);
    assert.equal(dialogueSample.questions.filter((question) => question.phase === 'situation').length, 6);
    assert.equal(dialogueSample.questions.filter((question) => question.phase === 'needs').length, 14);
    assert.equal(dialogueSample.questions.filter((question) => question.phase === 'confirmation').length, 1);
  });

  it('points every Q-04P answer next step at an existing question or END', () => {
    const ids = new Set(dialogueSample.questions.map((question) => question.id));
    for (const answer of dialogueSample.card.answers) {
      assert.ok(ids.has(answer.next) || answer.next === 'END', answer.next);
    }
  });
});

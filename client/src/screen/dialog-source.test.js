import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sendAnswer, startDialog } from './dialog-source.js';
import questions from './stub-script.js';

const FORMS = ['buttons', 'slider', 'catalog', 'compare', 'styles', 'chips', 'scale', 'rank', 'show'];

describe('dialog source stub', () => {
  it('has nine questions, one per form, with unique ids', () => {
    assert.equal(questions.length, 9);
    assert.deepEqual(questions.map((question) => question.form), FORMS);
    const ids = questions.map((question) => question.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('starts with the first question and walks to a closing reply', () => {
    const first = startDialog();
    assert.equal(first.question.id, questions[0].id);
    assert.equal(first.reply, questions[0].text);

    let turn = first;
    for (let i = 1; i < questions.length; i += 1) {
      turn = sendAnswer({ type: 'form', questionId: questions[i - 1].id, form: questions[i - 1].form, value: 'x' });
      assert.equal(turn.question.id, questions[i].id);
      assert.equal(turn.reply, questions[i].text);
    }

    turn = sendAnswer({ type: 'form', questionId: questions[8].id, form: 'show', value: 'yes' });
    assert.equal(turn.question, null);
    assert.equal(typeof turn.reply, 'string');
    assert.ok(turn.reply.length > 0);
  });
});

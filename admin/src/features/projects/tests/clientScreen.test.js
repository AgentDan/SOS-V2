import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formAnswer,
  isChoiceForm,
  staleQuestionFromError,
  textAnswer,
} from '../model/clientScreen.js';
import { clientLogin } from '../model/pult.js';

describe('client screen model', () => {
  it('treats buttons and catalog as choice forms', () => {
    assert.equal(isChoiceForm('buttons'), true);
    assert.equal(isChoiceForm('catalog'), true);
    assert.equal(isChoiceForm('slider'), false);
  });

  it('builds the same answer bodies as the client dialog', () => {
    assert.deepEqual(formAnswer({ id: 'Q-01', form: 'catalog' }, 'desk-a'), {
      type: 'form',
      questionId: 'Q-01',
      form: 'catalog',
      value: 'desk-a',
    });
    assert.deepEqual(textAnswer('Для себя'), { type: 'text', text: 'Для себя' });
  });

  it('reads the current question from a 409 payload', () => {
    const stale = staleQuestionFromError({
      status: 409,
      data: { reply: 'Для кого?', question: { id: 'Q-01', text: 'Для кого?' }, done: false },
    });
    assert.equal(stale.question.id, 'Q-01');
    assert.equal(staleQuestionFromError({ status: 409, data: { error: 'Пользователь не привязан к проекту' } }), null);
  });

  it('marks a test client in the pult login helper', () => {
    const info = clientLogin('u1', [{ id: 'u1', login: 'tester', test: true }]);
    assert.equal(info.login, 'tester');
    assert.equal(info.test, true);
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDialogSource } from './dialog-source.js';

describe('dialog source', () => {
  it('starts the dialog through the server route', async () => {
    const calls = [];
    const api = async (path, options) => {
      calls.push({ path, options });
      return {
        reply: 'Для кого?',
        question: { id: 'Q-01', form: 'buttons', text: 'Для кого?', options: [] },
        done: false,
      };
    };
    const { startDialog } = createDialogSource(api);
    const turn = await startDialog();
    assert.deepEqual(calls, [{ path: '/api/dialog/start', options: undefined }]);
    assert.equal(turn.reply, 'Для кого?');
    assert.equal(turn.question.id, 'Q-01');
    assert.equal(turn.done, false);
  });

  it('sends an answer to the server and returns the next turn', async () => {
    const calls = [];
    const api = async (path, options) => {
      calls.push({ path, options });
      return { reply: '', question: null, done: true };
    };
    const { sendAnswer } = createDialogSource(api);
    const answer = { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'a1' };
    const turn = await sendAnswer(answer);
    assert.deepEqual(calls, [{
      path: '/api/dialog/answer',
      options: { method: 'POST', body: answer },
    }]);
    assert.deepEqual(turn, { reply: '', question: null, done: true });
  });

  it('returns the server error message when a request fails', async () => {
    const api = async () => {
      const error = new Error('Пользователь не привязан к проекту');
      error.status = 409;
      throw error;
    };
    const { startDialog, sendAnswer } = createDialogSource(api);
    assert.deepEqual(await startDialog(), {
      reply: 'Пользователь не привязан к проекту',
      question: null,
      done: false,
    });
    assert.deepEqual(await sendAnswer({ type: 'text', text: 'да' }), {
      reply: 'Пользователь не привязан к проекту',
      question: null,
      done: false,
    });
  });
});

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
    const turn = await startDialog('ru');
    assert.deepEqual(calls, [{ path: '/api/dialog/start?lang=ru', options: undefined }]);
    assert.equal(turn.reply, 'Для кого?');
    assert.equal(turn.question.id, 'Q-01');
    assert.equal(turn.done, false);
    assert.equal(turn.scene, null);
  });

  it('sends an answer to the server and returns the next turn', async () => {
    const calls = [];
    const api = async (path, options) => {
      calls.push({ path, options });
      return { reply: '', question: null, done: true };
    };
    const { sendAnswer } = createDialogSource(api);
    const answer = { type: 'form', questionId: 'Q-01', form: 'buttons', value: 'a1' };
    const turn = await sendAnswer(answer, 'sr');
    assert.deepEqual(calls, [{
      path: '/api/dialog/answer?lang=sr',
      options: { method: 'POST', body: answer },
    }]);
    assert.deepEqual(turn, { reply: '', question: null, done: true, scene: null });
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
      scene: null,
    });
    assert.deepEqual(await sendAnswer({ type: 'text', text: 'да' }), {
      reply: 'Пользователь не привязан к проекту',
      question: null,
      done: false,
      scene: null,
    });
  });

  it('puts scene items from the server into the turn', async () => {
    const api = async () => ({
      reply: '',
      question: null,
      done: true,
      scene: {
        items: [
          { key: 'Q-01', productId: 'desk-a', sku: 'DESK-A', name: 'Straight' },
          { key: 1, productId: 'skip-me' },
          { key: 'Q-02', productId: 'chair-a', sku: 'CHAIR-A', name: 'Chair' },
        ],
      },
    });
    const { startDialog } = createDialogSource(api);
    const turn = await startDialog();
    assert.deepEqual(turn.scene, [
      { key: 'Q-01', productId: 'desk-a', sku: 'DESK-A', name: 'Straight' },
      { key: 'Q-02', productId: 'chair-a', sku: 'CHAIR-A', name: 'Chair' },
    ]);
  });

  it('restarts the dialog with the requested language', async () => {
    const calls = [];
    const api = async (path, options) => {
      calls.push({ path, options });
      return { reply: 'Za koga je?', question: { id: 'Q-01' }, done: false };
    };
    const { restartDialog } = createDialogSource(api);
    await restartDialog('sr');
    assert.deepEqual(calls, [{ path: '/api/dialog/restart?lang=sr', options: { method: 'POST' } }]);
  });

  it('leaves scene null when the server sends no scene', async () => {
    const api = async () => ({ reply: 'Для кого?', question: { id: 'Q-01' }, done: false });
    const { startDialog } = createDialogSource(api);
    assert.equal((await startDialog()).scene, null);
  });
});

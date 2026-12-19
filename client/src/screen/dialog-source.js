import { api as defaultApi } from '../api/client.js';

function failedTurn(error) {
  return {
    reply: error?.message || 'Не удалось выполнить запрос',
    question: null,
    done: false,
  };
}

function asTurn(data) {
  return {
    reply: typeof data?.reply === 'string' ? data.reply : '',
    question: data?.question || null,
    done: data?.done === true,
  };
}

export function createDialogSource(api = defaultApi) {
  async function startDialog() {
    try {
      return asTurn(await api('/api/dialog/start'));
    } catch (error) {
      return failedTurn(error);
    }
  }

  async function sendAnswer(answer) {
    try {
      return asTurn(await api('/api/dialog/answer', { method: 'POST', body: answer }));
    } catch (error) {
      return failedTurn(error);
    }
  }

  return { startDialog, sendAnswer };
}

const dialog = createDialogSource();

export function startDialog() {
  return dialog.startDialog();
}

export function sendAnswer(answer) {
  return dialog.sendAnswer(answer);
}

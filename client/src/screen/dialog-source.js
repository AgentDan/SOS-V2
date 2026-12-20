import { api as defaultApi } from '../api/client.js';

function failedTurn(error) {
  return {
    reply: error?.message || 'Не удалось выполнить запрос',
    question: null,
    done: false,
    scene: null,
  };
}

function asScene(data) {
  if (!Array.isArray(data?.scene?.items)) return null;
  return data.scene.items
    .filter((item) => typeof item?.key === 'string' && typeof item?.productId === 'string')
    .map((item) => ({
      key: item.key,
      productId: item.productId,
      sku: item.sku,
      name: item.name,
    }));
}

function asTurn(data) {
  return {
    reply: typeof data?.reply === 'string' ? data.reply : '',
    question: data?.question || null,
    done: data?.done === true,
    scene: asScene(data),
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

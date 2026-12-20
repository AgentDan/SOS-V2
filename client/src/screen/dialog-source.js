import { api as defaultApi } from '../api/client.js';
import { getInitialLang } from '../landing/i18n.js';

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

function langQuery(lang) {
  const code = lang || getInitialLang();
  return `?lang=${encodeURIComponent(code)}`;
}

export function createDialogSource(api = defaultApi) {
  async function startDialog(lang) {
    try {
      return asTurn(await api(`/api/dialog/start${langQuery(lang)}`));
    } catch (error) {
      return failedTurn(error);
    }
  }

  async function sendAnswer(answer, lang) {
    try {
      return asTurn(await api(`/api/dialog/answer${langQuery(lang)}`, { method: 'POST', body: answer }));
    } catch (error) {
      return failedTurn(error);
    }
  }

  async function restartDialog(lang) {
    try {
      return asTurn(await api(`/api/dialog/restart${langQuery(lang)}`, { method: 'POST' }));
    } catch (error) {
      return failedTurn(error);
    }
  }

  return { startDialog, sendAnswer, restartDialog };
}

const dialog = createDialogSource();

export function startDialog(lang) {
  return dialog.startDialog(lang);
}

export function sendAnswer(answer, lang) {
  return dialog.sendAnswer(answer, lang);
}

export function restartDialog(lang) {
  return dialog.restartDialog(lang);
}

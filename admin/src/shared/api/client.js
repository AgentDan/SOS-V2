import { englishAuthMessage } from './errors.js';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export async function api(path, options = {}) {
  const { skipAuthRedirect = false, body, headers, raw = false, ...rest } = options;
  const init = {
    credentials: 'same-origin',
    ...rest,
    headers: { ...(headers || {}) },
  };

  if (body !== undefined) {
    if (raw) {
      init.body = body;
    } else {
      init.headers['Content-Type'] = 'application/json';
      init.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
  }

  const response = await fetch(path, init);
  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (response.status === 401) {
    if (!skipAuthRedirect && unauthorizedHandler) unauthorizedHandler();
    const error = new Error(englishAuthMessage(data?.error || 'Требуется вход'));
    error.status = 401;
    error.data = data;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(englishAuthMessage(data?.error || 'Не удалось выполнить запрос'));
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

import { englishAuthMessage } from './errors.js';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

function readPayload(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

function settle(status, data, skipAuthRedirect) {
  if (status === 401) {
    if (!skipAuthRedirect && unauthorizedHandler) unauthorizedHandler();
    const error = new Error(englishAuthMessage(data?.error || 'Требуется вход'));
    error.status = 401;
    error.data = data;
    throw error;
  }

  if (status < 200 || status >= 300) {
    const error = new Error(englishAuthMessage(data?.error || 'Не удалось выполнить запрос'));
    error.status = status;
    error.data = data;
    throw error;
  }

  return data;
}

function apiWithProgress(path, { method = 'GET', body, headers, raw = false, skipAuthRedirect = false, onUploadProgress }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, path);
    xhr.withCredentials = true;
    const nextHeaders = { ...(headers || {}) };
    let payload = body;
    if (body !== undefined && !raw) {
      nextHeaders['Content-Type'] = 'application/json';
      payload = typeof body === 'string' ? body : JSON.stringify(body);
    }
    Object.entries(nextHeaders).forEach(([key, value]) => {
      if (value != null) xhr.setRequestHeader(key, value);
    });
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) {
        onUploadProgress(null);
        return;
      }
      onUploadProgress(event.total ? event.loaded / event.total : 1);
    };
    xhr.onload = () => {
      try {
        resolve(settle(xhr.status, readPayload(xhr.responseText), skipAuthRedirect));
      } catch (err) {
        reject(err);
      }
    };
    xhr.onerror = () => {
      reject(new Error('The request could not be completed.'));
    };
    xhr.send(payload === undefined ? null : payload);
  });
}

export async function api(path, options = {}) {
  const { skipAuthRedirect = false, body, headers, raw = false, onUploadProgress, ...rest } = options;

  if (typeof onUploadProgress === 'function') {
    return apiWithProgress(path, {
      method: rest.method,
      body,
      headers,
      raw,
      skipAuthRedirect,
      onUploadProgress,
    });
  }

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
  return settle(response.status, readPayload(await response.text()), skipAuthRedirect);
}

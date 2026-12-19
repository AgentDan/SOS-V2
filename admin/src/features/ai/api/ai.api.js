import { api } from '../../../shared/api/client.js';

export function getAi() {
  return api('/api/admin/ai');
}

export function saveAi(body) {
  return api('/api/admin/ai', { method: 'PATCH', body });
}

export function checkAi() {
  return api('/api/admin/ai/check', { method: 'POST' });
}

export function tryPhrase(body) {
  return api('/api/admin/ai/try', { method: 'POST', body });
}

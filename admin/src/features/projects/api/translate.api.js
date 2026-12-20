import { api } from '../../../shared/api/client.js';

export function translateTexts(items) {
  return api('/api/admin/translate', { method: 'POST', body: { items } });
}

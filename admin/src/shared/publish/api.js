import { api } from '../api/client.js';

export function fetchPublishStatus() {
  return api('/api/admin/publish/status');
}

import { api } from '../../../shared/api/client.js';

function journalPath(projectId, { limit, before } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', String(limit));
  if (before) params.set('before', before);
  const query = params.toString();
  const root = `/api/admin/projects/${encodeURIComponent(projectId)}/journal`;
  return query ? `${root}?${query}` : root;
}

export function listJournal(projectId, options) {
  return api(journalPath(projectId, options));
}

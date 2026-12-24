import { api } from '../../../shared/api/client.js';

function turnsPath(projectId, { limit, before } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', String(limit));
  if (before) params.set('before', before);
  const query = params.toString();
  const root = `/api/admin/projects/${encodeURIComponent(projectId)}/turns`;
  return query ? `${root}?${query}` : root;
}

export function listTurns(projectId, options) {
  return api(turnsPath(projectId, options));
}

export function getTurn(projectId, turnId) {
  return api(`/api/admin/projects/${encodeURIComponent(projectId)}/turns/${encodeURIComponent(turnId)}`);
}

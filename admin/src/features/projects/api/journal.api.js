import { api } from '../../../shared/api/client.js';

function journalRoot(projectId) {
  return `/api/admin/projects/${encodeURIComponent(projectId)}/journal`;
}

function journalPath(projectId, { limit, before } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', String(limit));
  if (before) params.set('before', before);
  const query = params.toString();
  const root = journalRoot(projectId);
  return query ? `${root}?${query}` : root;
}

export function listJournal(projectId, options) {
  return api(journalPath(projectId, options));
}

export function getJournalSummary(projectId) {
  return api(`${journalRoot(projectId)}/summary`);
}

export function getJournalConversation(projectId, conversationId) {
  return api(`${journalRoot(projectId)}/${encodeURIComponent(conversationId)}`);
}

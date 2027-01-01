import { api } from '../../../shared/api/client.js';

function root(projectId) {
  return `/api/admin/projects/${encodeURIComponent(projectId)}/test-clients`;
}

function langQuery(lang) {
  return `?lang=${encodeURIComponent(lang || 'ru')}`;
}

export function listTestClients(projectId) {
  return api(`${root(projectId)}`);
}

export function startTestClient(projectId, userId, lang) {
  return api(`${root(projectId)}/${encodeURIComponent(userId)}/start${langQuery(lang)}`);
}

export function answerTestClient(projectId, userId, lang, body) {
  return api(`${root(projectId)}/${encodeURIComponent(userId)}/answer${langQuery(lang)}`, {
    method: 'POST',
    body,
  });
}

export function resetTestClient(projectId, userId, lang) {
  return api(`${root(projectId)}/${encodeURIComponent(userId)}/reset${langQuery(lang)}`, {
    method: 'POST',
  });
}

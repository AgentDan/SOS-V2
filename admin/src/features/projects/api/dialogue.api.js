import { api } from '../../../shared/api/client.js';

function dialoguePath(projectId) {
  return `/api/admin/projects/${encodeURIComponent(projectId)}/dialogue`;
}

export function getDialogue(projectId) {
  return api(dialoguePath(projectId));
}

export function getNeedKeys(projectId) {
  return api(`${dialoguePath(projectId)}/need-keys`);
}

export function createQuestion(projectId, body) {
  return api(`${dialoguePath(projectId)}/questions`, { method: 'POST', body });
}

export function saveQuestion(projectId, questionId, body) {
  return api(`${dialoguePath(projectId)}/questions/${encodeURIComponent(questionId)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteQuestion(projectId, questionId) {
  return api(`${dialoguePath(projectId)}/questions/${encodeURIComponent(questionId)}`, {
    method: 'DELETE',
  });
}

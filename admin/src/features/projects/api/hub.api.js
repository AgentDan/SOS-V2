import { api } from '../../../shared/api/client.js';

export function listHubUsers() {
  return api('/api/admin/users');
}

export function getHubUserDialog(id) {
  return api(`/api/admin/users/${encodeURIComponent(id)}/dialog`);
}

export function stepBackHubUserDialog(id) {
  return api(`/api/admin/users/${encodeURIComponent(id)}/dialog/step-back`, { method: 'POST' });
}

export function getHubDialogue(projectId) {
  return api(`/api/admin/projects/${encodeURIComponent(projectId)}/dialogue`);
}

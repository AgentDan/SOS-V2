import { api } from '../../../shared/api/client.js';

export function listPultUsers() {
  return api('/api/admin/users');
}

export function getPultUserDialog(id) {
  return api(`/api/admin/users/${encodeURIComponent(id)}/dialog`);
}

export function getPultDialogue(projectId) {
  return api(`/api/admin/projects/${encodeURIComponent(projectId)}/dialogue`);
}

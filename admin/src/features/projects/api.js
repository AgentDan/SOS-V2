import { api } from '../../shared/api/client.js';

export function listProjects() {
  return api('/api/admin/projects');
}

export function createProject(payload) {
  return api('/api/admin/projects', { method: 'POST', body: payload });
}

export function updateProject(id, body) {
  return api(`/api/admin/projects/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
  });
}

export function deleteProject(id) {
  return api(`/api/admin/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function listUsers() {
  return api('/api/admin/users');
}

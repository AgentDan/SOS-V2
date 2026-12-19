import { api } from '../../shared/api/client.js';

export function listUsers() {
  return api('/api/admin/users');
}

export function createUser(payload) {
  return api('/api/admin/users', { method: 'POST', body: payload });
}

export function updateUser(id, body) {
  return api(`/api/admin/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
  });
}

export function setUserPassword(id, password) {
  return api(`/api/admin/users/${encodeURIComponent(id)}/password`, {
    method: 'POST',
    body: { password },
  });
}

export function deleteUser(id) {
  return api(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getUserDialog(id) {
  return api(`/api/admin/users/${encodeURIComponent(id)}/dialog`);
}

export function resetUserDialog(id) {
  return api(`/api/admin/users/${encodeURIComponent(id)}/dialog/reset`, { method: 'POST' });
}

export function fetchCurrentUser() {
  return api('/api/auth/me');
}

export function listProjects() {
  return api('/api/admin/projects');
}

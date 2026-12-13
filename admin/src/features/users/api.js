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

export function deleteUser(id) {
  return api(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

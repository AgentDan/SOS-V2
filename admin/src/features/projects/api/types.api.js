import { api } from '../../../shared/api/client.js';

function typesPath(projectId) {
  return `/api/admin/projects/${encodeURIComponent(projectId)}/types`;
}

export function listTypes(projectId) {
  return api(typesPath(projectId));
}

export function createType(projectId, name) {
  return api(typesPath(projectId), { method: 'POST', body: { name } });
}

export function renameType(projectId, typeId, name) {
  return api(`${typesPath(projectId)}/${encodeURIComponent(typeId)}`, {
    method: 'PATCH',
    body: { name },
  });
}

export function deleteType(projectId, typeId) {
  return api(`${typesPath(projectId)}/${encodeURIComponent(typeId)}`, { method: 'DELETE' });
}

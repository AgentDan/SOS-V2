import { api } from '../../../shared/api/client.js';

function environmentPath(projectId) {
  return `/api/admin/projects/${encodeURIComponent(projectId)}/environment`;
}

export function getEnvironment(projectId) {
  return api(environmentPath(projectId));
}

export function uploadEnvironmentFile(projectId, { filename, file, onProgress }) {
  const query = new URLSearchParams({ filename: filename || '' });
  return api(`${environmentPath(projectId)}/file?${query}`, {
    method: 'PUT',
    raw: true,
    body: file,
    headers: { 'Content-Type': 'model/gltf-binary' },
    onUploadProgress: onProgress,
  });
}

export function restoreDefaultEnvironment(projectId) {
  return api(`${environmentPath(projectId)}/restore-default`, { method: 'POST' });
}

export function saveEnvironmentSettings(projectId, body) {
  return api(`${environmentPath(projectId)}/settings`, { method: 'PATCH', body });
}

export function environmentFileUrl(projectId) {
  return api(`${environmentPath(projectId)}/url`);
}

export function environmentPreviewUrl(projectId) {
  return `${environmentPath(projectId)}/file`;
}

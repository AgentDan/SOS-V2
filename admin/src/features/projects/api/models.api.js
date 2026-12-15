import { api } from '../../../shared/api/client.js';

function modelsPath(projectId) {
  return `/api/admin/projects/${encodeURIComponent(projectId)}/models`;
}

export function listModels(projectId) {
  return api(modelsPath(projectId));
}

export function uploadModel(projectId, { name, filename, file }) {
  const query = new URLSearchParams({ name, filename: filename || '' });
  return api(`${modelsPath(projectId)}?${query}`, {
    method: 'POST',
    raw: true,
    body: file,
    headers: { 'Content-Type': 'model/gltf-binary' },
  });
}

export function replaceModelFile(projectId, modelId, { filename, file }) {
  const query = new URLSearchParams({ filename: filename || '' });
  return api(`${modelsPath(projectId)}/${encodeURIComponent(modelId)}/file?${query}`, {
    method: 'PUT',
    raw: true,
    body: file,
    headers: { 'Content-Type': 'model/gltf-binary' },
  });
}

export function renameModel(projectId, modelId, name) {
  return api(`${modelsPath(projectId)}/${encodeURIComponent(modelId)}`, {
    method: 'PATCH',
    body: { name },
  });
}

export function deleteModel(projectId, modelId) {
  return api(`${modelsPath(projectId)}/${encodeURIComponent(modelId)}`, { method: 'DELETE' });
}

export function modelFileUrl(projectId, modelId) {
  return api(`${modelsPath(projectId)}/${encodeURIComponent(modelId)}/url`);
}

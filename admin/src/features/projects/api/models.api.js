import { api } from '../../../shared/api/client.js';

function modelsPath(projectId) {
  return `/api/admin/projects/${encodeURIComponent(projectId)}/models`;
}

export function listModels(projectId) {
  return api(modelsPath(projectId));
}

export function modelFileUrl(projectId, modelId) {
  return api(`${modelsPath(projectId)}/${encodeURIComponent(modelId)}/url`);
}

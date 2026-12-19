import { api } from '../../../shared/api/client.js';

function productsPath(projectId) {
  return `/api/admin/projects/${encodeURIComponent(projectId)}/products`;
}

export function listProducts(projectId) {
  return api(productsPath(projectId));
}

export function createProduct(projectId, body) {
  return api(productsPath(projectId), { method: 'POST', body });
}

export function updateProduct(projectId, productId, body) {
  return api(`${productsPath(projectId)}/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    body,
  });
}

export function deleteProduct(projectId, productId) {
  return api(`${productsPath(projectId)}/${encodeURIComponent(productId)}`, { method: 'DELETE' });
}

export function uploadProductModel(projectId, productId, { filename, file, onProgress }) {
  const query = new URLSearchParams({ filename: filename || '' });
  return api(`${productsPath(projectId)}/${encodeURIComponent(productId)}/model?${query}`, {
    method: 'PUT',
    raw: true,
    body: file,
    headers: { 'Content-Type': 'model/gltf-binary' },
    onUploadProgress: onProgress,
  });
}

export function removeProductModel(projectId, productId) {
  return api(`${productsPath(projectId)}/${encodeURIComponent(productId)}/model`, { method: 'DELETE' });
}

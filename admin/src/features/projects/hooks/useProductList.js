import { useCallback, useEffect, useState } from 'react';
import { modelFileUrl } from '../api/models.api.js';
import {
  createProduct,
  deleteProduct,
  listProducts,
  removeProductModel,
  updateProduct,
  uploadProductModel,
} from '../api/products.api.js';

export function useProductList(projectId) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async ({ initial = false } = {}) => {
    if (!projectId) return;
    if (initial) setLoading(true);
    setError('');
    try {
      const data = await listProducts(projectId);
      setProducts(data?.products || []);
    } catch (err) {
      if (initial) setProducts([]);
      setError(err.message || 'Could not load products');
    } finally {
      if (initial) setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load({ initial: true });
  }, [load]);

  return {
    products,
    loading,
    error,
    reload: () => load({ initial: true }),
    create: async (body) => {
      const data = await createProduct(projectId, body);
      await load();
      return data.product;
    },
    update: async (productId, body) => {
      const data = await updateProduct(projectId, productId, body);
      await load();
      return data.product;
    },
    remove: async (productId) => {
      await deleteProduct(projectId, productId);
      await load();
    },
    uploadModel: async (productId, payload) => {
      const data = await uploadProductModel(projectId, productId, payload);
      await load();
      return data.product;
    },
    removeModel: async (productId) => {
      await removeProductModel(projectId, productId);
      await load();
    },
    downloadModel: async (modelId) => {
      const data = await modelFileUrl(projectId, modelId);
      if (data?.url) window.open(data.url, '_blank', 'noopener,noreferrer');
    },
  };
}

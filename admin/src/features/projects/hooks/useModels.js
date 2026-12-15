import { useCallback, useEffect, useState } from 'react';
import {
  deleteModel,
  listModels,
  modelFileUrl,
  renameModel,
  replaceModelFile,
  uploadModel,
} from '../api/models.api.js';

export function useModels(projectId) {
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [storageOff, setStorageOff] = useState(false);

  const load = useCallback(async ({ initial = false } = {}) => {
    if (!projectId) return;
    if (initial) setLoading(true);
    setError('');
    setStorageOff(false);
    try {
      const data = await listModels(projectId);
      setModels(data.models || []);
    } catch (err) {
      setModels([]);
      if (err.status === 503) setStorageOff(true);
      else setError(err.message || 'Could not load models');
    } finally {
      if (initial) setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load({ initial: true });
  }, [load]);

  return {
    models,
    loading,
    error,
    storageOff,
    reload: () => load(),
    upload: async (payload) => {
      const data = await uploadModel(projectId, payload);
      await load();
      return data;
    },
    replace: async (modelId, payload) => {
      const data = await replaceModelFile(projectId, modelId, payload);
      await load();
      return data;
    },
    rename: async (modelId, name) => {
      const data = await renameModel(projectId, modelId, name);
      await load();
      return data;
    },
    remove: async (modelId) => {
      await deleteModel(projectId, modelId);
      await load();
    },
    download: async (model) => {
      const data = await modelFileUrl(projectId, model.id);
      if (data?.url) window.open(data.url, '_blank', 'noopener,noreferrer');
    },
  };
}

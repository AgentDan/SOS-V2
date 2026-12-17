import { useCallback, useEffect, useState } from 'react';
import { createType, deleteType, listTypes, renameType } from '../api/types.api.js';

export function useTypes(projectId) {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async ({ initial = false } = {}) => {
    if (!projectId) return;
    if (initial) setLoading(true);
    setError('');
    try {
      const data = await listTypes(projectId);
      setTypes(data?.types || []);
    } catch (err) {
      if (initial) setTypes([]);
      setError(err.message || 'Could not load types');
    } finally {
      if (initial) setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load({ initial: true });
  }, [load]);

  return {
    types,
    loading,
    error,
    reload: () => load({ initial: true }),
    create: async (name) => {
      const data = await createType(projectId, name);
      await load();
      return data.type;
    },
    rename: async (typeId, name) => {
      const data = await renameType(projectId, typeId, name);
      await load();
      return data.type;
    },
    remove: async (typeId) => {
      await deleteType(projectId, typeId);
      await load();
    },
  };
}

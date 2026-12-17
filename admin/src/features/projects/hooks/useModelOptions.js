import { useCallback, useEffect, useState } from 'react';
import { listModels } from '../api/models.api.js';

export function useModelOptions(projectId) {
  const [models, setModels] = useState([]);
  const [unavailable, setUnavailable] = useState(false);

  const load = useCallback(async () => {
    if (!projectId) return null;
    try {
      const data = await listModels(projectId);
      return data?.models || [];
    } catch {
      return null;
    }
  }, [projectId]);

  const apply = useCallback((next) => {
    if (next) {
      setModels(next);
      setUnavailable(false);
    } else {
      setModels([]);
      setUnavailable(true);
    }
    return next;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setModels([]);
    setUnavailable(false);
    load().then((next) => {
      if (!cancelled) apply(next);
    });
    return () => {
      cancelled = true;
    };
  }, [load, apply]);

  return {
    models,
    unavailable,
    reload: async () => apply(await load()),
  };
}

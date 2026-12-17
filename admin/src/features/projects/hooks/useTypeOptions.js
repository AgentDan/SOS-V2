import { useCallback, useEffect, useState } from 'react';
import { listTypes } from '../api/types.api.js';

export function useTypeOptions(projectId) {
  const [types, setTypes] = useState([]);
  const [unavailable, setUnavailable] = useState(false);

  const load = useCallback(async () => {
    if (!projectId) return null;
    try {
      const data = await listTypes(projectId);
      return data?.types || [];
    } catch {
      return null;
    }
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    setTypes([]);
    setUnavailable(false);
    load().then((next) => {
      if (cancelled) return;
      if (next) {
        setTypes(next);
        setUnavailable(false);
      } else {
        setTypes([]);
        setUnavailable(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  return { types, unavailable };
}

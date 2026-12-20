import { useCallback, useEffect, useState } from 'react';
import {
  environmentPreviewUrl,
  getEnvironment,
  restoreDefaultEnvironment,
  saveEnvironmentSettings,
  uploadEnvironmentFile,
} from '../api/environment.api.js';

export function useEnvironment(projectId) {
  const [environment, setEnvironment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [storageOff, setStorageOff] = useState(false);

  const load = useCallback(async ({ initial = false } = {}) => {
    if (!projectId) return;
    if (initial) setLoading(true);
    setError('');
    try {
      const data = await getEnvironment(projectId);
      const next = data?.environment || null;
      setEnvironment(next);
      setStorageOff(!next);
    } catch (err) {
      if (initial) setEnvironment(null);
      if (err.status === 503) setStorageOff(true);
      setError(err.status === 503 ? 'Storage is not configured' : (err.message || 'Could not load the environment'));
    } finally {
      if (initial) setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load({ initial: true });
  }, [load]);

  return {
    environment,
    loading,
    error,
    storageOff,
    reload: () => load({ initial: true }),
    replace: async (file, onProgress) => {
      const data = await uploadEnvironmentFile(projectId, {
        filename: file.name,
        file,
        onProgress,
      });
      setEnvironment(data.environment);
      setStorageOff(false);
      return data.environment;
    },
    restoreDefault: async () => {
      const data = await restoreDefaultEnvironment(projectId);
      setEnvironment(data.environment);
      setStorageOff(false);
      return data.environment;
    },
    saveSettings: async (body) => {
      const data = await saveEnvironmentSettings(projectId, body);
      setEnvironment(data.environment);
      setStorageOff(false);
      return data.environment;
    },
    getUrl: useCallback(async () => environmentPreviewUrl(projectId), [projectId]),
  };
}

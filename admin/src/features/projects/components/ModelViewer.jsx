import { useEffect, useRef, useState } from 'react';
import { startModelViewer } from '../model/modelViewer.js';

export function ModelViewer({ projectId, modelId }) {
  const hostRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let viewer = null;
    setStatus('loading');
    setError('');

    async function load() {
      try {
        const response = await fetch(
          `/api/admin/projects/${encodeURIComponent(projectId)}/models/${encodeURIComponent(modelId)}/file`,
          { credentials: 'same-origin' },
        );
        if (!response.ok) throw new Error('Could not load the 3D model');
        const buffer = await response.arrayBuffer();
        if (cancelled || !hostRef.current) return;
        viewer = startModelViewer(hostRef.current, buffer);
        setStatus('ready');
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setError(err.message || 'Could not load the 3D model');
        }
      }
    }

    load();
    return () => {
      cancelled = true;
      viewer?.dispose();
    };
  }, [projectId, modelId]);

  return (
    <div className="mb-3 overflow-hidden rounded-card border border-line bg-sand">
      <div ref={hostRef} className="h-60 w-full" />
      {status === 'loading' ? (
        <p className="m-0 px-3 py-2 text-ui text-muted" role="status">Loading 3D model…</p>
      ) : null}
      {status === 'error' ? (
        <p className="m-0 px-3 py-2 text-ui text-danger" role="alert">{error}</p>
      ) : null}
      {status === 'ready' ? (
        <p className="m-0 px-3 py-2 text-ui text-muted">Drag to rotate, scroll to zoom.</p>
      ) : null}
    </div>
  );
}

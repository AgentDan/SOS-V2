import { useEffect, useRef, useState } from 'react';
import { startModelViewer } from '../model/modelViewer.js';
import { ModelLoadProgress } from './ModelLoadProgress.jsx';

async function readModelBuffer(response, onProgress, cancelled) {
  const total = Number(response.headers.get('content-length')) || 0;
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    if (!cancelled()) onProgress(total ? 1 : null);
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (cancelled()) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
    loaded += value.byteLength;
    onProgress(total ? Math.min(1, loaded / total) : null);
  }

  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes.buffer;
}

export function ModelViewer({
  projectId,
  modelId,
  getUrl,
  look,
  lighting,
  surroundings,
}) {
  const hostRef = useRef(null);
  const viewerRef = useRef(null);
  const lightingRef = useRef(lighting);
  const surroundingsRef = useRef(surroundings);
  const [status, setStatus] = useState('loading');
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');

  lightingRef.current = lighting;
  surroundingsRef.current = surroundings;

  useEffect(() => {
    let cancelled = false;
    let viewer = null;
    setStatus('loading');
    setProgress(null);
    setError('');

    async function load() {
      try {
        let response;
        if (typeof getUrl === 'function') {
          const url = await getUrl();
          response = await fetch(url, { credentials: 'same-origin' });
        } else {
          response = await fetch(
            `/api/admin/projects/${encodeURIComponent(projectId)}/models/${encodeURIComponent(modelId)}/file`,
            { credentials: 'same-origin' },
          );
        }
        if (!response.ok) throw new Error('Could not load the 3D model');
        const buffer = await readModelBuffer(response, (value) => {
          if (!cancelled) setProgress(value);
        }, () => cancelled);
        if (cancelled || !buffer || !hostRef.current) return;
        setProgress(1);
        viewer = startModelViewer(hostRef.current, buffer, {
          look,
          lighting: lightingRef.current,
          surroundings: surroundingsRef.current,
        });
        viewerRef.current = viewer;
        viewer.applySettings?.({
          lighting: lightingRef.current,
          surroundings: surroundingsRef.current,
        });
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
      viewerRef.current = null;
      viewer?.dispose();
    };
  }, [projectId, modelId, getUrl, look]);

  useEffect(() => {
    viewerRef.current?.applySettings?.({ lighting, surroundings });
  }, [lighting, surroundings]);

  return (
    <div className="mb-3 overflow-hidden rounded-card border border-line bg-sand">
      <div ref={hostRef} className="h-60 w-full" />
      {status === 'loading' ? (
        <div className="px-3 py-2">
          <ModelLoadProgress label="Loading 3D model…" value={progress} />
        </div>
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

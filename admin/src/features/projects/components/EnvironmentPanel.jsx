import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';
import { useEnvironment } from '../hooks/useEnvironment.js';
import {
  cloneLighting,
  cloneSurroundings,
  environmentFileError,
  environmentUploadedLabel,
  formatEnvironmentFileSize,
  formatEnvironmentSize,
} from '../model/environment.js';
import { EnvironmentSettings } from './EnvironmentSettings.jsx';
import { ModelLoadProgress } from './ModelLoadProgress.jsx';
import { ModelViewer } from './ModelViewer.jsx';

export function EnvironmentPanel({ projectId }) {
  const api = useEnvironment(projectId);
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [uploadBlocked, setUploadBlocked] = useState(false);
  const [lighting, setLighting] = useState(() => cloneLighting());
  const [surroundings, setSurroundings] = useState(() => cloneSurroundings());
  const [saving, setSaving] = useState(false);
  const environment = api.environment;
  const blocked = api.storageOff || uploadBlocked;

  useEffect(() => {
    setError('');
    setConfirm(false);
    setUploadBlocked(false);
  }, [projectId]);

  useEffect(() => {
    if (!environment) return;
    setLighting(cloneLighting(environment.lighting));
    setSurroundings(cloneSurroundings(environment.surroundings));
  }, [environment]);

  async function choose(file) {
    const fileError = environmentFileError(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    setUploading(true);
    setUploadProgress(null);
    setError('');
    try {
      await api.replace(file, (value) => setUploadProgress(value));
      setUploadProgress(1);
    } catch (err) {
      if (err.status === 503) setUploadBlocked(true);
      setError(err.status === 503 ? 'Storage is not configured' : (err.message || 'Could not upload the model'));
    } finally {
      setUploading(false);
    }
  }

  async function confirmRestore() {
    setRestoring(true);
    setError('');
    try {
      await api.restoreDefault();
      setConfirm(false);
    } catch (err) {
      if (err.status === 503) setUploadBlocked(true);
      setError(err.status === 503 ? 'Storage is not configured' : (err.message || 'Could not restore the default environment'));
    } finally {
      setRestoring(false);
    }
  }

  async function saveLighting() {
    setSaving(true);
    setError('');
    try {
      await api.saveSettings({ lighting, surroundings });
    } catch (err) {
      setError(err.message || 'Could not save lighting');
    } finally {
      setSaving(false);
    }
  }

  if (api.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (api.error && !environment) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{api.error}</p>
        <Button kind="secondary" onClick={() => api.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="mt-3.5">
      <Card as="section" className="p-4">
        {environment ? (
          <div>
            <ModelViewer
              key={environment.updatedAt}
              getUrl={api.getUrl}
              look="environment"
              lighting={lighting}
              surroundings={surroundings}
            />
            <div className="flex flex-wrap items-center gap-2">
              <p className="m-0 font-semibold">{environment.originalFileName}</p>
              {environment.isDefault ? <Pill>Default</Pill> : null}
            </div>
            <p className="m-0 text-ui text-muted">{formatEnvironmentSize(environment.sizeMm)}</p>
            <p className="m-0 text-ui text-muted">{formatEnvironmentFileSize(environment.bytes)}</p>
            <p className="m-0 text-ui text-muted">{environmentUploadedLabel(environment)}</p>
          </div>
        ) : (
          <p className="m-0 text-ui text-muted">No environment model yet.</p>
        )}
        {blocked ? (
          <p className="mt-3 text-danger" role="status">Storage is not configured</p>
        ) : null}
        <input
          ref={inputRef}
          type="file"
          accept=".glb,model/gltf-binary"
          tabIndex={-1}
          disabled={blocked || uploading}
          className="sr-only"
          aria-label="Replace .glb"
          onChange={(event) => {
            const file = event.target.files?.[0] || null;
            event.target.value = '';
            if (file) choose(file);
          }}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button disabled={uploading || blocked} onClick={() => inputRef.current?.click()}>
            {uploading ? 'Uploading…' : 'Replace .glb'}
          </Button>
          {environment && !environment.isDefault ? (
            <Button
              kind="secondary"
              disabled={uploading || restoring}
              onClick={() => {
                setError('');
                setConfirm(true);
              }}
            >
              Restore default
            </Button>
          ) : null}
        </div>
        {uploading ? <ModelLoadProgress label="Uploading…" value={uploadProgress} /> : null}
        {environment ? (
          <EnvironmentSettings
            lighting={lighting}
            surroundings={surroundings}
            disabled={saving}
            saving={saving}
            onLighting={setLighting}
            onSurroundings={setSurroundings}
            onSave={saveLighting}
          />
        ) : null}
        {error && !confirm ? <p className="mt-2 text-danger" role="alert">{error}</p> : null}
      </Card>
      {confirm ? (
        <Dialog title="Restore default" onClose={() => { if (!restoring) setConfirm(false); }}>
          <p>Restore the default environment model? The current file will be replaced.</p>
          {error ? <p className="mt-3 text-danger" role="alert">{error}</p> : null}
          <div className="mt-4 flex gap-2">
            <Button kind="secondary" disabled={restoring} onClick={() => setConfirm(false)}>Cancel</Button>
            <Button disabled={restoring} onClick={confirmRestore}>Restore default</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

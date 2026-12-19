import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { modelFileError } from '../model/models.js';
import { productModelMeta, removeModelMessage } from '../model/products.js';
import { ModelLoadProgress } from './ModelLoadProgress.jsx';
import { ModelViewer } from './ModelViewer.jsx';

export function ProductModelPane({ projectId, product, storageOff, onUpload, onDownload, onRemove }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [uploadBlocked, setUploadBlocked] = useState(false);
  const model = product.model;
  const meta = productModelMeta(model);
  const blocked = storageOff || uploadBlocked;
  const uploadLabel = uploading ? 'Uploading…' : model ? 'Replace file' : 'Upload .glb';

  useEffect(() => {
    setError('');
    setConfirm(false);
  }, [product.id]);

  async function choose(file) {
    const fileError = modelFileError(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    setUploading(true);
    setUploadProgress(null);
    setError('');
    try {
      await onUpload(file, (value) => setUploadProgress(value));
      setUploadProgress(1);
    } catch (err) {
      if (err.status === 503) setUploadBlocked(true);
      setError(err.message || 'Could not upload the model');
    } finally {
      setUploading(false);
    }
  }

  async function download() {
    setError('');
    try {
      await onDownload();
    } catch (err) {
      setError(err.message || 'Could not create a download link');
    }
  }

  async function confirmRemove() {
    setRemoving(true);
    setError('');
    try {
      await onRemove();
      setConfirm(false);
    } catch (err) {
      setError(err.message || 'Could not remove the model');
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div>
      {model && meta ? (
        <div>
          <ModelViewer projectId={projectId} modelId={model.id} />
          <p className="m-0 font-semibold">{meta.name}</p>
          <p className="m-0 text-ui text-muted">{meta.size}</p>
          <p className="m-0 text-ui text-muted">{meta.file}</p>
          <p className="m-0">{meta.uploadedBy}</p>
          <p className="m-0 text-ui text-muted">{meta.uploadedAt}</p>
        </div>
      ) : (
        <p className="m-0 rounded-ctl border border-dashed border-line px-3 py-4 text-ui text-muted">
          No 3D model for this product yet.
        </p>
      )}
      {blocked ? (
        <p className="mt-3 rounded-lg bg-amber-soft px-3 py-2 text-amber-ink" role="status">
          Storage is not configured. Ask a developer to set the S3 variables.
        </p>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        accept=".glb,model/gltf-binary"
        tabIndex={-1}
        disabled={blocked || uploading}
        className="sr-only"
        aria-label={model ? 'Replace file' : 'Upload .glb'}
        onChange={(event) => {
          const file = event.target.files?.[0] || null;
          event.target.value = '';
          if (file) choose(file);
        }}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={uploading || blocked} onClick={() => inputRef.current?.click()}>
          {uploadLabel}
        </Button>
        {model ? (
          <>
            <Button kind="secondary" disabled={uploading} onClick={download}>Download</Button>
            <Button kind="danger" disabled={uploading} onClick={() => { setError(''); setConfirm(true); }}>Remove model</Button>
          </>
        ) : null}
      </div>
      {uploading ? <ModelLoadProgress label="Uploading…" value={uploadProgress} /> : null}
      {error && !confirm ? <p className="mt-2 text-danger" role="alert">{error}</p> : null}
      {confirm ? (
        <Dialog title="Remove model" onClose={() => { if (!removing) setConfirm(false); }}>
          <p>{removeModelMessage(product.sku)}</p>
          {error ? <p className="mt-3 text-danger" role="alert">{error}</p> : null}
          <div className="mt-4 flex gap-2">
            <Button kind="secondary" disabled={removing} onClick={() => setConfirm(false)}>Cancel</Button>
            <Button kind="danger" disabled={removing} onClick={confirmRemove}>Remove model</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

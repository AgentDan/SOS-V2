import { useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { TextInput, controlClassName } from '../../../shared/ui/TextInput.jsx';
import { modelFileError, nameFromFile } from '../model/models.js';

export function UploadModelDialog({ onUpload, onClose }) {
  const [file, setFile] = useState(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  function chooseFile(next) {
    setFile(next);
    setName(next ? nameFromFile(next.name) : '');
    setError(next ? modelFileError(next) : '');
  }

  async function submit() {
    const fileError = modelFileError(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    if (!name.trim()) {
      setError('Model name is required');
      return;
    }
    setUploading(true);
    setError('');
    try {
      await onUpload({ file, name: name.trim(), filename: file.name });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  const fileError = error === 'Choose a .glb file' || error === 'Model is too large (max 25 MB)' ? error : '';

  return (
    <Dialog title="Upload model" onClose={onClose}>
      <Field id="model-file" label="GLB file" error={fileError}>
        <input
          id="model-file"
          type="file"
          accept=".glb,model/gltf-binary"
          className={`${controlClassName()} w-full`}
          onChange={(event) => chooseFile(event.target.files?.[0] || null)}
        />
      </Field>
      <Field id="model-name" label="Name" error={fileError ? '' : error} className="mt-3">
        <TextInput id="model-name" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
      </Field>
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={uploading} onClick={submit}>{uploading ? 'Uploading…' : 'Upload model'}</Button>
      </div>
    </Dialog>
  );
}

export function ReplaceModelDialog({ model, onReplace, onClose }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  async function submit() {
    const fileError = modelFileError(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    setUploading(true);
    setError('');
    try {
      await onReplace(model.id, { file, filename: file.name });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog title={`Replace ${model.name}`} onClose={onClose}>
      <Field id="replace-model-file" label="GLB file" error={error}>
        <input
          id="replace-model-file"
          type="file"
          accept=".glb,model/gltf-binary"
          className={`${controlClassName()} w-full`}
          onChange={(event) => {
            const next = event.target.files?.[0] || null;
            setFile(next);
            setError(next ? modelFileError(next) : '');
          }}
        />
      </Field>
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={uploading} onClick={submit}>{uploading ? 'Uploading…' : 'Replace'}</Button>
      </div>
    </Dialog>
  );
}

export function RenameModelDialog({ model, onRename, onClose }) {
  const [name, setName] = useState(model.name);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim()) {
      setError('Model name is required');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onRename(model.id, name.trim());
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Rename model" onClose={onClose}>
      <Field id="rename-model-name" label="Name" error={error}>
        <TextInput id="rename-model-name" value={name} maxLength={80} autoFocus onChange={(event) => setName(event.target.value)} />
      </Field>
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={busy} onClick={submit}>Save</Button>
      </div>
    </Dialog>
  );
}

export function DeleteModelDialog({ model, onDelete, onClose }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await onDelete(model.id);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Delete model" onClose={onClose}>
      <p>Delete model {model.name}? This cannot be undone.</p>
      {error ? <p className="mt-2 text-danger" role="alert">{error}</p> : null}
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>Cancel</Button>
        <Button
          kind="danger"
          className="border-transparent bg-danger text-white disabled:bg-danger-line disabled:text-white"
          disabled={busy}
          onClick={submit}
        >
          Delete
        </Button>
      </div>
    </Dialog>
  );
}

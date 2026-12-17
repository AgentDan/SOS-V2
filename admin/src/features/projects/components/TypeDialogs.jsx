import { useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { typeNameError } from '../model/types.js';

export function AddTypeDialog({ onCreate, onClose }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    const nameError = typeNameError(name);
    if (nameError) {
      setError(nameError);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onCreate(name.trim());
      onClose();
    } catch (err) {
      setError(err.message || 'Could not add the type');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Add type" onClose={onClose}>
      <Field id="type-name" label="Name" error={error}>
        <TextInput
          id="type-name"
          value={name}
          maxLength={40}
          className="w-full"
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={busy} onClick={submit}>{busy ? 'Adding…' : 'Add type'}</Button>
      </div>
    </Dialog>
  );
}

export function RenameTypeDialog({ type, onRename, onClose }) {
  const [name, setName] = useState(type.name);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    const nameError = typeNameError(name);
    if (nameError) {
      setError(nameError);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onRename(name.trim());
      onClose();
    } catch (err) {
      setError(err.message || 'Could not rename the type');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Rename type" onClose={onClose}>
      <Field id="rename-type-name" label="Name" error={error}>
        <TextInput
          id="rename-type-name"
          value={name}
          maxLength={40}
          className="w-full"
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</Button>
      </div>
    </Dialog>
  );
}

export function DeleteTypeDialog({ type, onDelete, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await onDelete();
    } catch (err) {
      setError(err.message || 'Could not delete the type');
      setBusy(false);
    }
  }

  return (
    <Dialog title="Delete type" onClose={onClose}>
      <p>Delete type {type.name}? This cannot be undone.</p>
      {error ? <p className="mt-3 text-danger" role="alert">{error}</p> : null}
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>Cancel</Button>
        <Button kind="danger" disabled={busy} onClick={confirm}>Delete type</Button>
      </div>
    </Dialog>
  );
}

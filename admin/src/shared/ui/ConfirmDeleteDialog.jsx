import { useState } from 'react';
import { Button } from './Button.jsx';
import { deleteConfirmEnabled } from './confirmDelete.js';
import { Dialog } from './Dialog.jsx';
import { Field } from './Field.jsx';
import { TextInput } from './TextInput.jsx';

export function ConfirmDeleteDialog({
  title,
  message,
  confirmValue,
  actionLabel,
  busyLabel = 'Deleting…',
  error = '',
  busy = false,
  onConfirm,
  onClose,
  children,
}) {
  const [typed, setTyped] = useState('');
  const enabled = deleteConfirmEnabled(typed, confirmValue) && !busy;
  const fieldId = 'delete-confirm';

  return (
    <Dialog title={title} onClose={onClose}>
      {message ? <p className="mt-2 text-sm text-muted">{message}</p> : null}
      {children}
      <Field
        id={fieldId}
        label={`Type ${confirmValue} to confirm`}
        error={error}
        className="mt-3"
      >
        <TextInput
          id={fieldId}
          type="text"
          autoComplete="off"
          autoFocus
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </Field>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button kind="secondary" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button
          kind="danger"
          className="border-transparent bg-danger text-white disabled:bg-danger-line disabled:text-white"
          disabled={!enabled}
          onClick={onConfirm}
        >
          {busy ? busyLabel : actionLabel}
        </Button>
      </div>
    </Dialog>
  );
}

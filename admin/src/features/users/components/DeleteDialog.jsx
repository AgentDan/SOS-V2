import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { DELETE_REASONS, deleteConfirmEnabled } from '../model.js';

export function DeleteUserDialog({ user, typed, error, onTyped, onConfirm, onClose }) {
  const enabled = deleteConfirmEnabled(typed, user.login);
  return (
    <Dialog title={`Delete user ${user.login}?`} onClose={onClose}>
      <p className="mt-2 text-sm text-muted">The account is removed, all sessions end at once, and this cannot be undone.</p>
      <p className="mt-2 rounded-lg bg-amber-soft px-2.5 py-2 text-sm text-amber-ink">Not sure? Disable or archive the account instead</p>
      <Field id="delete-confirm" label={`Type ${user.login} to confirm`} error={error} className="mt-3">
        <TextInput id="delete-confirm" type="text" autoComplete="off" value={typed} onChange={(event) => onTyped(event.target.value)} />
      </Field>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          kind="danger"
          className="border-transparent bg-danger text-white disabled:bg-danger-line disabled:text-white"
          disabled={!enabled}
          onClick={onConfirm}
        >
          Delete user
        </Button>
        <Button kind="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Dialog>
  );
}

export function BlockedUserDialog({ user, onClose }) {
  return (
    <Dialog title={`You cannot delete ${user.login}`} onClose={onClose}>
      <ul className="mt-3 list-disc pl-5 text-sm text-muted">
        {DELETE_REASONS.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      <Button kind="secondary" className="mt-4" onClick={onClose}>
        Close
      </Button>
    </Dialog>
  );
}

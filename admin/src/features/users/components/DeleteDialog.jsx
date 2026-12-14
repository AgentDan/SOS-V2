import { useEffect, useRef } from 'react';
import { DELETE_REASONS, deleteConfirmEnabled } from '../model.js';

function useDialogKeys(onClose) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const focusTarget = dialog?.querySelector('#delete-confirm') || dialog?.querySelector('button, input, select');
    focusTarget?.focus();
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const nodes = [...dialog.querySelectorAll('button, input, select, textarea, a[href]')].filter((el) => !el.disabled);
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return ref;
}

export function DeleteUserDialog({ user, typed, error, onTyped, onConfirm, onClose }) {
  const ref = useDialogKeys(onClose);
  const enabled = deleteConfirmEnabled(typed, user.login);
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-charcoal/45 p-5" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="w-full max-w-[440px] rounded-[14px] border border-line bg-white p-5" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title" ref={ref}>
        <h2 id="delete-dialog-title" className="m-0 font-display text-xl font-bold">Delete user {user.login}?</h2>
        <p className="mt-2 text-sm text-muted">The account is removed, all sessions end at once, and this cannot be undone.</p>
        <p className="mt-2 rounded-lg bg-amber-soft px-2.5 py-2 text-sm text-amber-ink">Not sure? Use Disable instead</p>
        <label className="mt-3 flex flex-col gap-1.5 text-[13px] font-medium" htmlFor="delete-confirm">
          <span>Type {user.login} to confirm</span>
          <input id="delete-confirm" type="text" autoComplete="off" value={typed} className="h-11 rounded-[10px] border border-line-strong px-3" onChange={(event) => onTyped(event.target.value)} />
        </label>
        {error ? <p className="mt-2 text-[13px] text-danger">{error}</p> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="h-10 cursor-pointer rounded-[10px] bg-danger px-3.5 font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#f3c7c4]" disabled={!enabled} onClick={onConfirm}>Delete user</button>
          <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export function BlockedUserDialog({ user, onClose }) {
  const ref = useDialogKeys(onClose);
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-charcoal/45 p-5" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="w-full max-w-[440px] rounded-[14px] border border-line bg-white p-5" role="dialog" aria-modal="true" aria-labelledby="blocked-dialog-title" ref={ref}>
        <h2 id="blocked-dialog-title" className="m-0 font-display text-xl font-bold">You cannot delete {user.login}</h2>
        <ul className="mt-3 list-disc pl-5 text-sm text-muted">
          {DELETE_REASONS.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <button type="button" className="mt-4 h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

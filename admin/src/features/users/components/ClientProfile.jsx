import { useCallback, useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';
import { useUsers } from '../hooks.js';
import { dialogQuestionLabel, dialogStatusLabel, formatDialogDate } from '../model.js';

const statusTone = {
  'not-started': 'neutral',
  'in-progress': 'warn',
  done: 'ok',
};

function ResetQuestionnaireDialog({ login, error, busy, onConfirm, onClose }) {
  return (
    <Dialog title={`Reset the questionnaire for ${login}?`} onClose={onClose}>
      <p className="mt-2 text-sm text-muted">
        All of his answers will be deleted and he will start from the first question. This cannot be undone.
      </p>
      {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          kind="danger"
          className="border-transparent bg-danger text-white disabled:bg-danger-line disabled:text-white"
          disabled={busy}
          onClick={onConfirm}
        >
          Reset
        </Button>
        <Button kind="secondary" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Dialog>
  );
}

export function ClientProfile({ user, onNotice }) {
  const usersApi = useUsers();
  const [dialog, setDialog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await usersApi.dialog(user.id);
      setDialog(data);
    } catch (err) {
      setDialog(null);
      setError(err.message || 'Could not load this client profile');
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.projectId, usersApi.dialog]);

  useEffect(() => {
    let cancelled = false;
    setConfirmOpen(false);
    setResetError('');
    setLoading(true);
    setError('');
    usersApi.dialog(user.id)
      .then((data) => {
        if (!cancelled) setDialog(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setDialog(null);
          setError(err.message || 'Could not load this client profile');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user.id, user.projectId, usersApi.dialog]);

  async function confirmReset() {
    if (!user?.id) return;
    setResetting(true);
    setResetError('');
    try {
      await usersApi.resetDialog(user.id);
      setConfirmOpen(false);
      onNotice?.(`Questionnaire reset for ${user.login}`);
      await load();
    } catch (err) {
      setResetError(err.message || 'Could not reset this questionnaire');
    } finally {
      setResetting(false);
    }
  }

  const noProject = dialog?.status === 'no-project';
  const canReset = Boolean(dialog) && !noProject && dialog.status !== 'not-started';
  const steps = Array.isArray(dialog?.steps) ? dialog.steps : [];

  return (
    <section className="mt-4 flex min-w-0 flex-col gap-3">
      <h3 className="m-0 text-sm font-semibold">Client profile</h3>
      {loading ? <p className="m-0 text-ui text-muted">Loading…</p> : null}
      {!loading && error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
          <p className="m-0">{error}</p>
          <Button kind="secondary" onClick={() => load()}>
            Try again
          </Button>
        </div>
      ) : null}
      {!loading && !error && dialog ? (
        noProject ? (
          <p className="m-0 text-ui text-muted">This client has no project, so there is no dialog.</p>
        ) : (
          <>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <p className="m-0 min-w-0 break-words font-semibold">{dialog.projectName || 'unknown'}</p>
              <Pill tone={statusTone[dialog.status] || 'neutral'}>{dialogStatusLabel(dialog.status)}</Pill>
            </div>
            <p className="m-0 text-ui text-muted">
              Started {formatDialogDate(dialog.startedAt)} · Last activity {formatDialogDate(dialog.updatedAt)} · Answers:{' '}
              {dialog.answeredCount ?? steps.length}
            </p>
            {steps.length ? (
              <ol className="m-0 max-h-64 list-none overflow-y-auto p-0">
                {steps.map((step, index) => (
                  <li key={`${step.questionId}-${step.at || index}`} className="border-t border-line py-2 first:border-t-0 first:pt-0">
                    <p className="m-0 text-ui font-semibold">
                      {index + 1}. {dialogQuestionLabel(step.questionText, step.questionId)}
                    </p>
                    <p className="m-0 text-ui">{step.answerLabel}</p>
                    <p className="m-0 text-cap text-muted">{formatDialogDate(step.at)}</p>
                  </li>
                ))}
                {dialog.current ? (
                  <li className="border-t border-line py-2 text-muted">
                    <p className="m-0 text-ui">Waiting at: {dialogQuestionLabel(dialog.current.text, dialog.current.id)}</p>
                  </li>
                ) : null}
              </ol>
            ) : (
              <>
                <p className="m-0 text-ui text-muted">No answers yet.</p>
                {dialog.current ? (
                  <p className="m-0 text-ui text-muted">Waiting at: {dialogQuestionLabel(dialog.current.text, dialog.current.id)}</p>
                ) : null}
              </>
            )}
            <div>
              <Button kind="secondary" disabled={!canReset} onClick={() => setConfirmOpen(true)}>
                Reset questionnaire
              </Button>
            </div>
          </>
        )
      ) : null}
      {confirmOpen ? (
        <ResetQuestionnaireDialog
          login={user.login}
          error={resetError}
          busy={resetting}
          onConfirm={confirmReset}
          onClose={() => {
            if (!resetting) {
              setConfirmOpen(false);
              setResetError('');
            }
          }}
        />
      ) : null}
    </section>
  );
}

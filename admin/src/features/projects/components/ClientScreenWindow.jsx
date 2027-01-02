import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { TextInput, controlClassName } from '../../../shared/ui/TextInput.jsx';
import { useClientScreen } from '../hooks/useClientScreen.js';
import {
  CLIENT_SCREEN_LANGS,
  DIALOG_DONE,
  isChoiceForm,
  NO_TEST_CLIENT,
  questionOptions,
  UNSUPPORTED_FORM,
} from '../model/clientScreen.js';

function ResetIcon() {
  return (
    <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M13.2 8A5.2 5.2 0 1 1 11.4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M11.2 2.4v2.8H8.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M4 4l8 8M12 4l-8 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ClientScreenWindow({ projectId, open, onClose, onTurn, initialUserId = '', revision = 0 }) {
  const screen = useClientScreen({ projectId, open, onTurn, initialUserId, revision });
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) setConfirmReset(false);
  }, [open]);

  useEffect(() => {
    if (!open || !confirmReset) return undefined;
    function onKey(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setConfirmReset(false);
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [confirmReset, open]);

  if (!open) return null;

  const noClients = screen.clientsReady && !screen.clients.length;
  const options = questionOptions(screen.question);
  const choice = screen.question && isChoiceForm(screen.question.form);
  const unsupported = Boolean(screen.question) && !choice;

  return (
    <div
      className="fixed right-4 bottom-4 z-30 flex w-[min(22rem,calc(100vw-2rem))] max-h-[min(28rem,calc(100vh-12rem))] flex-col rounded-card border border-line bg-white"
      role="dialog"
      aria-label="Client screen"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <select
          className={`${controlClassName()} min-w-0 flex-1`}
          aria-label="Test client"
          value={screen.userId}
          disabled={screen.busy || noClients}
          onChange={(event) => screen.setUserId(event.target.value)}
        >
          {screen.clients.map((client) => (
            <option key={client.id} value={client.id}>{client.login}</option>
          ))}
        </select>
        <div className="flex gap-1" role="group" aria-label="Language">
          {CLIENT_SCREEN_LANGS.map((code) => (
            <button
              key={code}
              type="button"
              className={`ui-choice min-h-8 px-2 ${screen.lang === code ? 'is-on' : ''}`}
              disabled={screen.busy}
              onClick={() => screen.setLang(code)}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
        <Button
          kind="secondary"
          className="px-2"
          title="Reset"
          aria-label="Reset"
          disabled={screen.busy || !screen.userId}
          onClick={() => setConfirmReset(true)}
        >
          <ResetIcon />
        </Button>
        <Button
          kind="secondary"
          className="px-2"
          title="Close"
          aria-label="Close"
          onClick={onClose}
        >
          <CloseIcon />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-3 py-3">
        {confirmReset ? (
          <div className="mb-3 rounded-ctl border border-line bg-cream p-3">
            <p className="m-0 text-ui text-ink">Сбросить диалог этого тестового клиента?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                kind="danger"
                disabled={screen.busy}
                onClick={async () => {
                  await screen.reset();
                  setConfirmReset(false);
                }}
              >
                Reset
              </Button>
              <Button kind="secondary" disabled={screen.busy} onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

        {!screen.clientsReady ? (
          <p className="m-0 text-ui text-muted" role="status">Loading…</p>
        ) : null}

        {noClients ? (
          <p className="m-0 text-ui text-ink">{NO_TEST_CLIENT}</p>
        ) : null}

        {screen.error ? (
          <p className="m-0 text-ui text-danger" role="alert">{screen.error}</p>
        ) : null}

        {!noClients && screen.clientsReady ? (
          <>
            {screen.reply ? <p className="m-0 whitespace-pre-wrap text-ui text-ink">{screen.reply}</p> : null}
            {screen.done ? (
              <div className="mt-3 flex items-center gap-2">
                <p className="m-0 text-ui font-semibold text-ink">{DIALOG_DONE}</p>
                <Button
                  kind="secondary"
                  className="px-2"
                  title="Reset"
                  aria-label="Reset"
                  disabled={screen.busy}
                  onClick={() => setConfirmReset(true)}
                >
                  <ResetIcon />
                </Button>
              </div>
            ) : null}
            {screen.question?.text ? (
              <p className="mt-3 m-0 text-ui font-semibold text-ink">{screen.question.text}</p>
            ) : null}
            {choice ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {options.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="ui-choice"
                    disabled={screen.busy}
                    onClick={() => screen.sendChoice(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ) : null}
            {unsupported ? (
              <p className="mt-3 m-0 text-ui text-muted">{UNSUPPORTED_FORM}</p>
            ) : null}
          </>
        ) : null}
      </div>

      {!noClients ? (
        <form
          className="flex gap-2 border-t border-line px-3 py-2"
          onSubmit={(event) => {
            event.preventDefault();
            screen.sendText();
          }}
        >
          <TextInput
            className="min-w-0 flex-1"
            value={screen.text}
            disabled={screen.busy || screen.done || !screen.userId}
            aria-label="Answer"
            onChange={(event) => screen.setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              screen.sendText();
            }}
          />
          <Button type="submit" disabled={screen.busy || screen.done || !screen.userId || !screen.text.trim()}>
            Send
          </Button>
        </form>
      ) : null}
    </div>
  );
}

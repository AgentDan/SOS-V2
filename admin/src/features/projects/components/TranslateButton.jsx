import { Button } from '../../../shared/ui/Button.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';

function TranslateIcon({ busy = false }) {
  if (busy) {
    return (
      <span
        className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        aria-hidden="true"
      />
    );
  }

  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.87 15.07l-2.54-2.51.03-.03A17.5 17.5 0 0 0 14.07 6H17V4h-7V2H8v2H1v2h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2zm-2.62 7l1.62-4.33L19.12 17z"
      />
    </svg>
  );
}

function statusTone(status) {
  if (status.startsWith('Done')) return 'ok';
  if (status === 'Nothing to translate') return 'neutral';
  return 'warn';
}

export function TranslateButton({ busy, status, error, onClick, compact = false }) {
  const label = busy ? 'Translating…' : 'Translate to EN and SR';
  const hint = 'Fills only empty EN and SR fields from the Russian text';

  if (compact) {
    return (
      <div className="flex min-w-0 flex-col items-end gap-1">
        <div className="flex items-center gap-2">
          {status ? <Pill tone={statusTone(status)}>{status}</Pill> : null}
          {error ? <Pill tone="danger">{error}</Pill> : null}
          <Button
            kind="secondary"
            disabled={busy}
            aria-label={label}
            title={hint}
            onClick={onClick}
          >
            <TranslateIcon busy={busy} />
            <span>{busy ? '…' : 'EN · SR'}</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p className="m-0 text-ui text-muted">{hint}</p>
        <Button kind="secondary" disabled={busy} onClick={onClick}>
          <TranslateIcon busy={busy} />
          {label}
        </Button>
      </div>
      {status ? <p className="m-0 text-ui text-muted" role="status">{status}</p> : null}
      {error ? <p className="m-0 text-ui text-danger" role="alert">{error}</p> : null}
    </div>
  );
}

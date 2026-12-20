import { Button } from '../../../shared/ui/Button.jsx';

function TranslateIcon() {
  return (
    <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M2 3h7v2H4v6h2v2H2V3zm5 3h7v8H7V6zm2 2v4h3V8H9z"
      />
    </svg>
  );
}

export function TranslateButton({ busy, status, error, onClick, compact = false }) {
  const label = busy ? 'Translating…' : 'Translate to EN and SR';

  if (compact) {
    return (
      <div className="flex min-w-0 flex-col items-end gap-1">
        <Button
          kind="secondary"
          className="px-2"
          disabled={busy}
          aria-label={label}
          title="Fills only empty EN and SR fields from the Russian text"
          onClick={onClick}
        >
          <TranslateIcon />
        </Button>
        {status ? <p className="m-0 text-ui text-muted" role="status">{status}</p> : null}
        {error ? <p className="m-0 text-ui text-danger" role="alert">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p className="m-0 text-ui text-muted">Fills only empty EN and SR fields from the Russian text</p>
        <Button kind="secondary" disabled={busy} onClick={onClick}>
          <span className="mr-1.5">
            <TranslateIcon />
          </span>
          {label}
        </Button>
      </div>
      {status ? <p className="m-0 text-ui text-muted" role="status">{status}</p> : null}
      {error ? <p className="m-0 text-ui text-danger" role="alert">{error}</p> : null}
    </div>
  );
}

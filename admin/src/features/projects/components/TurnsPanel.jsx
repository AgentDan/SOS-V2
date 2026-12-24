import { useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { useTurns } from '../hooks/useTurns.js';
import {
  formatStepCount,
  formatTurnMs,
  formatTurnTime,
  isCutField,
  shortClientId,
} from '../model/turns.js';

function FieldBlock({ title, value }) {
  if (isCutField(value)) {
    return (
      <div>
        <p className="m-0 text-cap font-semibold text-muted">{title}</p>
        <p className="mt-1 text-ui text-muted">Cut: too large</p>
        {typeof value.preview === 'string' ? (
          <pre className="mt-1 max-h-48 overflow-auto rounded-ctl border border-line bg-cream p-2 font-mono text-cap text-ink">{value.preview}</pre>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <p className="m-0 text-cap font-semibold text-muted">{title}</p>
      <pre className="mt-1 max-h-48 overflow-auto rounded-ctl border border-line bg-cream p-2 font-mono text-cap text-ink">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

function StepRow({ step }) {
  const [open, setOpen] = useState(false);
  const failed = Boolean(step.error);

  return (
    <li className={`rounded-ctl border px-3 py-2 ${failed ? 'border-danger-line bg-danger-soft' : 'border-line bg-white'}`}>
      <button
        type="button"
        className="flex w-full cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-1 border-0 bg-transparent p-0 text-left"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <span className="font-semibold text-ink">{step.id}</span>
        <span className="text-ui text-ink">{step.block}</span>
        <span className="font-mono text-cap text-muted">{step.file}</span>
        <span className="ml-auto text-cap text-muted">{formatTurnMs(step.ms)}</span>
      </button>
      {failed ? (
        <p className="mt-2 text-ui text-danger" role="alert">{step.error}</p>
      ) : null}
      {open ? (
        <div className="mt-3 grid gap-3">
          <FieldBlock title="Input" value={step.input} />
          <FieldBlock title="Output" value={step.output} />
        </div>
      ) : null}
    </li>
  );
}

export function TurnsPanel({ projectId }) {
  const list = useTurns(projectId);

  if (list.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (list.error && !list.turns.length) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{list.error}</p>
        <Button kind="secondary" onClick={() => list.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="mt-3.5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button kind="secondary" onClick={() => list.reload()}>Refresh</Button>
      </div>
      {list.error ? (
        <p className="mb-3 text-danger" role="alert">{list.error}</p>
      ) : null}
      {list.turns.length ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
          <div>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {list.turns.map((turn) => {
                const active = turn.id === list.selectedId;
                return (
                  <li key={turn.id}>
                    <button
                      type="button"
                      className={`flex w-full cursor-pointer flex-col gap-1 rounded-ctl border px-3 py-2 text-left ${active ? 'border-ember bg-sand' : 'border-line bg-white hover:bg-hover'}`}
                      onClick={() => list.select(turn.id)}
                    >
                      <span className="flex flex-wrap items-center gap-2 text-ui text-ink">
                        <span>{formatTurnTime(turn.at)}</span>
                        {turn.failed ? <span className="text-danger">failed</span> : null}
                      </span>
                      <span className="text-cap text-muted">
                        {shortClientId(turn.userId)}
                        {' · '}
                        {turn.packetType}
                        {' · '}
                        {formatStepCount(turn.stepCount)}
                        {' · '}
                        {formatTurnMs(turn.ms)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {list.hasMore ? (
              <div className="mt-3.5">
                <Button kind="secondary" disabled={list.loadingMore} onClick={() => list.loadMore()}>
                  {list.loadingMore ? 'Loading…' : 'Load more'}
                </Button>
              </div>
            ) : null}
          </div>
          <div>
            {list.detailLoading ? (
              <p className="text-sm text-muted" role="status">Loading…</p>
            ) : null}
            {list.detailError ? (
              <p className="text-danger" role="alert">{list.detailError}</p>
            ) : null}
            {list.selected?.steps?.length ? (
              <ol className="m-0 flex list-none flex-col gap-2 p-0">
                {list.selected.steps.map((step, index) => (
                  <StepRow key={`${step.id}-${index}`} step={step} />
                ))}
              </ol>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="text-ui text-muted">No turns yet</p>
      )}
    </div>
  );
}

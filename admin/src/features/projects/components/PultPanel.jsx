import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { ClientScreenWindow } from './ClientScreenWindow.jsx';
import { usePult } from '../hooks/usePult.js';
import {
  blockStepInTurn,
  clientActionText,
  clientLogin,
  dialogQuestionLabel,
  dialogStatusLabel,
  highlightForTurn,
  isTypingTarget,
  neighborTurnId,
  systemReplyText,
} from '../model/pult.js';
import { linksForBlock, PULT_BLOCKS, pultBlockByCode } from '../model/pultBlocks.js';
import {
  formatTurnMs,
  formatTurnTime,
  isCutField,
} from '../model/turns.js';

function PhoneIcon() {
  return (
    <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M5.2 2.5h5.6c.6 0 1 .4 1 1v9c0 .6-.4 1-1 1H5.2c-.6 0-1-.4-1-1v-9c0-.6.4-1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M7 12.2h2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function RefreshIcon() {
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

function StepRow({ step, open, onToggle }) {
  const failed = Boolean(step.error);

  return (
    <li className={`rounded-ctl border px-3 py-2 ${failed ? 'border-danger-line bg-danger-soft' : 'border-line bg-white'}`}>
      <button
        type="button"
        className="flex w-full cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-1 border-0 bg-transparent p-0 text-left"
        onClick={onToggle}
        aria-expanded={open}
      >
        <span className="font-semibold text-ink">{step.id}</span>
        <span className="text-ui text-ink">{step.block}</span>
        <span className="ml-auto text-cap text-muted">{formatTurnMs(step.ms)}</span>
      </button>
      {failed ? (
        <p className="mt-2 text-ui text-danger" role="alert">{step.error}</p>
      ) : null}
      {open ? (
        <div className="mt-3 grid gap-3">
          {step.file ? <p className="m-0 font-mono text-cap text-muted">{step.file}</p> : null}
          <FieldBlock title="In" value={step.input} />
          <FieldBlock title="Out" value={step.output} />
        </div>
      ) : null}
    </li>
  );
}

function LinksTable({ title, rows }) {
  return (
    <div>
      <h3 className="mt-4 mb-2 font-display text-base font-semibold">{title}</h3>
      <Table>
        <thead>
          <tr>
            <Th>Link</Th>
            <Th>Route</Th>
            <Th>Что идёт</Th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((link) => (
            <tr key={link.id}>
              <Td>{link.id}</Td>
              <Td>{`${link.from} → ${link.to}`}</Td>
              <Td>{link.what}</Td>
            </tr>
          )) : (
            <tr>
              <Td colSpan={3} className="text-ui text-muted">—</Td>
            </tr>
          )}
        </tbody>
      </Table>
    </div>
  );
}

function BlockPage({ block, turn, onOpenTab }) {
  const links = linksForBlock(block.code);
  const step = blockStepInTurn(turn, block.code);

  function openSettings(link) {
    if (link.kind === 'tab') onOpenTab?.(link.tab);
    if (link.kind === 'section' && link.hash) location.hash = link.hash;
  }

  return (
    <div className="min-w-0">
      <p className="m-0 font-semibold text-ink">{block.code}</p>
      <h2 className="mt-1 mb-0 font-display text-base font-semibold">{block.title}</h2>
      <p className="mt-2 text-ui text-ink">{block.description}</p>
      {!block.inCode ? (
        <p className="mt-2 text-ui text-muted">ещё не готов</p>
      ) : null}

      <h3 className="mt-4 mb-2 font-display text-base font-semibold">Turn</h3>
      {step ? (
        <div className="grid gap-3">
          {step.file ? <p className="m-0 font-mono text-cap text-muted">{step.file}</p> : null}
          <FieldBlock title="In" value={step.input} />
          <FieldBlock title="Out" value={step.output} />
        </div>
      ) : (
        <p className="m-0 text-ui text-muted">в этом ходе не участвовал</p>
      )}

      <LinksTable title="Links in" rows={links.incoming} />
      <LinksTable title="Links out" rows={links.outgoing} />

      <h3 className="mt-4 mb-2 font-display text-base font-semibold">Settings</h3>
      {block.settingsLinks.length ? (
        <p className="m-0 flex flex-wrap gap-2">
          {block.settingsLinks.map((link) => (
            <button
              key={`${link.kind}-${link.tab || link.hash}`}
              type="button"
              className="cursor-pointer border-0 bg-transparent p-0 text-ui text-ember underline"
              onClick={() => openSettings(link)}
            >
              {link.label}
            </button>
          ))}
        </p>
      ) : (
        <p className="m-0 text-ui text-ink">—</p>
      )}
    </div>
  );
}

function ClientColumn({ turn, users, dialog, error }) {
  if (!turn) {
    return <p className="m-0 text-ui text-muted">No turn selected</p>;
  }

  const info = clientLogin(turn.userId, users);
  if (info.deleted) {
    return (
      <div>
        <p className="m-0 text-ui text-ink">{info.login}</p>
        <p className="mt-1 text-ui text-muted">клиент удалён</p>
      </div>
    );
  }

  const steps = Array.isArray(dialog?.steps) ? dialog.steps : [];

  return (
    <div className="min-w-0">
      <p className="m-0 text-ui text-muted">Это текущее состояние клиента, а не состояние на момент хода.</p>
      <p className="mt-2 m-0 font-semibold text-ink">
        {info.login}
        {info.test ? <span className="ml-2 font-normal text-muted">test</span> : null}
      </p>
      {error ? <p className="mt-2 text-ui text-danger" role="alert">{error}</p> : null}
      {dialog ? (
        <>
          <p className="mt-2 m-0 text-ui text-ink">{dialogStatusLabel(dialog.status)}</p>
          <p className="mt-2 m-0 text-ui text-ink">
            {dialog.current
              ? dialogQuestionLabel(dialog.current.text, dialog.current.id)
              : '—'}
          </p>
          {steps.length ? (
            <ol className="mt-3 m-0 flex list-none flex-col gap-2 p-0">
              {steps.map((step, index) => (
                <li key={`${step.questionId}-${step.at || index}`}>
                  <p className="m-0 text-ui font-semibold">
                    {dialogQuestionLabel(step.questionText, step.questionId)}
                  </p>
                  <p className="m-0 text-ui text-ink">{step.answerLabel}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 m-0 text-ui text-muted">No answers yet</p>
          )}
        </>
      ) : null}
    </div>
  );
}

export function PultPanel({ projectId, onOpenTab }) {
  const pult = usePult(projectId);
  const [openBlock, setOpenBlock] = useState(null);
  const [openSteps, setOpenSteps] = useState(() => new Set());
  const [clientScreenOpen, setClientScreenOpen] = useState(false);
  const selectedReady = pult.selected?.id === pult.selectedId ? pult.selected : null;
  const highlight = useMemo(() => highlightForTurn(selectedReady), [selectedReady]);
  const selectedTurn = selectedReady || pult.turns.find((item) => item.id === pult.selectedId) || null;
  const block = openBlock ? pultBlockByCode(openBlock) : null;

  useEffect(() => {
    setOpenSteps(new Set());
  }, [pult.selectedId]);

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && clientScreenOpen) {
        event.preventDefault();
        setClientScreenOpen(false);
        return;
      }
      if (event.key === 'Escape' && openBlock) {
        event.preventDefault();
        setOpenBlock(null);
        return;
      }
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const nextId = neighborTurnId(pult.turns, pult.selectedId, direction);
      if (nextId) pult.select(nextId);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clientScreenOpen, openBlock, pult]);

  if (pult.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (pult.error && !pult.turns.length) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{pult.error}</p>
        <Button kind="secondary" onClick={() => pult.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="mt-3.5 min-w-0 overflow-x-hidden">
      <div className="mb-3 flex min-w-0 flex-wrap items-center gap-1">
        {PULT_BLOCKS.map((item) => {
          const involved = highlight.involved.has(item.code);
          const failed = highlight.failed.has(item.code);
          const opened = openBlock === item.code;
          const title = item.inCode ? item.title : `${item.title} · ещё не готов`;
          let tone = 'border-line bg-white text-ink hover:bg-hover';
          if (!item.inCode) tone = 'border-line bg-sand text-muted hover:bg-hover';
          if (involved) tone = 'border-ember bg-sand text-ink';
          if (failed) tone = 'border-danger-line bg-danger-soft text-danger';
          if (opened) tone = `${tone} outline outline-2 outline-ember`;
          return (
            <button
              key={item.code}
              type="button"
              title={title}
              aria-label={title}
              aria-pressed={opened}
              className={`cursor-pointer rounded-ctl border px-2 py-1 font-mono text-cap ${tone}`}
              onClick={() => setOpenBlock((current) => (current === item.code ? null : item.code))}
            >
              {item.code}
            </button>
          );
        })}
        <Button
          kind="secondary"
          className="ml-auto px-2"
          title="Client screen"
          aria-label="Client screen"
          aria-pressed={clientScreenOpen}
          onClick={() => setClientScreenOpen((value) => !value)}
        >
          <PhoneIcon />
        </Button>
        <Button
          kind="secondary"
          className="px-2"
          title="Refresh"
          aria-label="Refresh"
          onClick={() => pult.reload()}
        >
          <RefreshIcon />
        </Button>
      </div>

      {pult.error ? (
        <p className="mb-3 text-danger" role="alert">{pult.error}</p>
      ) : null}

      {pult.turns.length || block ? (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,16rem)]">
          <div className="min-w-0">
            {pult.turns.length ? (
              <>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {pult.turns.map((turn) => {
                    const active = turn.id === pult.selectedId;
                    const info = clientLogin(turn.userId, pult.users);
                    return (
                      <li key={turn.id}>
                        <button
                          type="button"
                          className={`flex w-full cursor-pointer flex-col gap-1 rounded-ctl border px-3 py-2 text-left ${active ? 'border-ember bg-sand' : 'border-line bg-white hover:bg-hover'}`}
                          onClick={() => pult.select(turn.id)}
                        >
                          <span className="flex flex-wrap items-center gap-2 text-ui text-ink">
                            <span>{formatTurnTime(turn.at)}</span>
                            {turn.failed ? <span className="text-danger">failed</span> : null}
                          </span>
                          <span className="text-cap text-muted">
                            {info.login}
                            {info.test ? ' · test' : ''}
                            {' · '}
                            {turn.packetType}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {pult.hasMore ? (
                  <div className="mt-3.5">
                    <Button kind="secondary" disabled={pult.loadingMore} onClick={() => pult.loadMore()}>
                      {pult.loadingMore ? 'Loading…' : 'Load more'}
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-ui text-muted">No turns yet</p>
            )}
          </div>

          <div className="min-w-0">
            {block ? (
              <BlockPage block={block} turn={selectedReady} onOpenTab={onOpenTab} />
            ) : (
              <>
                {pult.detailError ? (
                  <p className="text-danger" role="alert">{pult.detailError}</p>
                ) : null}
                {selectedReady ? (
                  <>
                    <p className="m-0 text-ui text-ink">{clientActionText(selectedReady, pult.questions)}</p>
                    <p className="mt-2 whitespace-pre-wrap text-ui text-ink">{systemReplyText(selectedReady, pult.questions)}</p>
                    {selectedReady.steps?.length ? (
                      <ol className="mt-3 m-0 flex list-none flex-col gap-2 p-0">
                        {selectedReady.steps.map((step, index) => {
                          const key = `${selectedReady.id}-${step.id}-${index}`;
                          return (
                            <StepRow
                              key={key}
                              step={step}
                              open={openSteps.has(key)}
                              onToggle={() => {
                                setOpenSteps((current) => {
                                  const next = new Set(current);
                                  if (next.has(key)) next.delete(key);
                                  else next.add(key);
                                  return next;
                                });
                              }}
                            />
                          );
                        })}
                      </ol>
                    ) : null}
                  </>
                ) : null}
              </>
            )}
          </div>

          <div className="min-w-0">
            <ClientColumn
              turn={selectedTurn}
              users={pult.users}
              dialog={pult.clientDialog}
              error={pult.clientError}
            />
          </div>
        </div>
      ) : (
        <p className="text-ui text-muted">No turns yet</p>
      )}
      <ClientScreenWindow
        projectId={projectId}
        open={clientScreenOpen}
        onClose={() => setClientScreenOpen(false)}
        onTurn={() => pult.followNewest()}
      />
    </div>
  );
}

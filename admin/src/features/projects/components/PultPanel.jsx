import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { Tabs } from '../../../shared/ui/Tabs.jsx';
import { ClientScreenWindow } from './ClientScreenWindow.jsx';
import { usePult } from '../hooks/usePult.js';
import {
  blockStepInTurn,
  clientLogin,
  clientSaw,
  dialogAnswerLabel,
  dialogQuestionLabel,
  dialogStatusLabel,
  hasTurnSummary,
  highlightForTurn,
  isTypingTarget,
  neighborTurnId,
  turnAnswerText,
  turnQuestionText,
  visibleTurns,
} from '../model/pult.js';
import { stepPhrase } from '../model/pultPhrases.js';
import { linksForBlock, PULT_BLOCKS, pultBlockByCode } from '../model/pultBlocks.js';
import {
  formatTurnMs,
  formatTurnTime,
  isCutField,
} from '../model/turns.js';

const BLOCK_TABS = [
  { id: 'turn', label: 'Ход' },
  { id: 'links', label: 'Связи' },
  { id: 'settings', label: 'Настройки' },
];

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

function EyeIcon() {
  return (
    <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M1.8 8s2.4-4.2 6.2-4.2S14.2 8 14.2 8s-2.4 4.2-6.2 4.2S1.8 8 1.8 8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle cx="8" cy="8" r="1.8" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function JsonIcon() {
  return (
    <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M6 3.5 3.2 8 6 12.5M10 3.5 12.8 8 10 12.5"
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

function StepDetails({ step }) {
  return (
    <div className="mt-3 grid gap-3">
      {step.file ? <p className="m-0 font-mono text-cap text-muted">{step.file}</p> : null}
      <FieldBlock title="In" value={step.input} />
      <FieldBlock title="Out" value={step.output} />
    </div>
  );
}

function StepRow({ step, phrase, open, onToggle }) {
  const failed = Boolean(step.error);

  return (
    <li className={`border-t border-line py-2 ${failed ? 'text-danger' : ''}`}>
      <button
        type="button"
        className="flex w-full cursor-pointer items-baseline gap-3 border-0 bg-transparent p-0 text-left"
        onClick={onToggle}
        aria-expanded={open}
      >
        <span className="min-w-10 font-mono text-cap font-semibold text-ember">{step.id}</span>
        <span className={`min-w-0 flex-1 text-ui ${failed ? 'text-danger' : 'text-ink'}`}>{phrase.text}</span>
        <span className="text-cap text-muted">{formatTurnMs(step.ms)}</span>
      </button>
      {open ? <StepDetails step={step} /> : null}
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

function BlockPage({ block, turn, questions, tab, onTab, onOpenTab }) {
  const links = linksForBlock(block.code);
  const step = blockStepInTurn(turn, block.code);
  const phrase = step ? stepPhrase(step, { questions, turn }) : null;
  const [openIo, setOpenIo] = useState(false);

  useEffect(() => {
    setOpenIo(false);
  }, [block.code, turn?.id]);

  function openSettings(link) {
    if (link.kind === 'tab') onOpenTab?.(link.tab);
    if (link.kind === 'section' && link.hash) location.hash = link.hash;
  }

  return (
    <div className="min-w-0">
      <h2 className="m-0 font-display text-base font-semibold">{block.title}</h2>
      <p className="mt-1 mb-0 font-mono text-cap text-muted">{block.code}</p>
      <p className="mt-2 text-ui text-ink">{block.description}</p>
      {!block.inCode ? (
        <p className="mt-2 text-ui text-muted">ещё не готов</p>
      ) : null}

      <Tabs label="Block" tabs={BLOCK_TABS} selected={tab} onSelect={onTab} />

      {tab === 'turn' ? (
        step ? (
          <div>
            <button
              type="button"
              className="flex w-full cursor-pointer items-baseline gap-3 border-0 bg-transparent p-0 text-left"
              onClick={() => setOpenIo((value) => !value)}
              aria-expanded={openIo}
            >
              <span className={`min-w-0 flex-1 text-ui ${phrase.failed ? 'text-danger' : 'text-ink'}`}>{phrase.text}</span>
            </button>
            {openIo ? <StepDetails step={step} /> : null}
          </div>
        ) : (
          <p className="m-0 text-ui text-muted">в этом ходе не участвовал</p>
        )
      ) : null}

      {tab === 'links' ? (
        <>
          <LinksTable title="Links in" rows={links.incoming} />
          <LinksTable title="Links out" rows={links.outgoing} />
        </>
      ) : null}

      {tab === 'settings' ? (
        block.settingsLinks.length ? (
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
        )
      ) : null}
    </div>
  );
}

function TurnListRow({ turn, questions, users, active, onSelect }) {
  const info = clientLogin(turn.userId, users);
  const summaryReady = hasTurnSummary(turn.summary);
  const question = summaryReady ? turnQuestionText(turn, questions) : '';
  const answer = summaryReady ? turnAnswerText(turn, questions) : '';

  return (
    <button
      type="button"
      className={`flex w-full cursor-pointer flex-col gap-1 rounded-ctl border-0 px-2.5 py-2 text-left ${active ? 'bg-sand' : 'bg-transparent hover:bg-hover'}`}
      onClick={onSelect}
    >
      {summaryReady && (question || answer) ? (
        <>
          {question ? <span className="text-ui text-ink">{question}</span> : null}
          {answer ? <span className="text-ui text-ink">{`→ ${answer}`}</span> : null}
        </>
      ) : (
        <span className="text-ui text-ink">{turn.packetType}</span>
      )}
      <span className="text-cap text-muted">
        {formatTurnTime(turn.at)}
        {' · '}
        {info.login}
        {info.test ? ' · test' : ''}
        {turn.summary?.understood === false ? ' · не понял' : ''}
        {turn.failed ? ' · failed' : ''}
      </span>
    </button>
  );
}

function ClientColumn({ turn, users, dialog, questions, error }) {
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
    <div className="flex min-h-full min-w-0 flex-col">
      <p className="m-0 font-semibold text-ink">
        {info.login}
        {info.test ? <span className="ml-2 font-normal text-muted">test</span> : null}
      </p>
      {error ? <p className="mt-2 text-ui text-danger" role="alert">{error}</p> : null}
      {dialog ? (
        <>
          <p className="mt-2 m-0 text-ui text-ink">{dialogStatusLabel(dialog.status)}</p>
          <p className="mt-2 m-0 text-ui text-ink">
            {dialog.current
              ? dialogQuestionLabel(dialog.current.text, dialog.current.id, questions)
              : '—'}
          </p>
          {steps.length ? (
            <ol className="mt-3 m-0 flex list-none flex-col gap-2 p-0">
              {steps.map((step, index) => (
                <li key={`${step.questionId}-${step.at || index}`}>
                  <p className="m-0 text-ui font-semibold">
                    {dialogQuestionLabel(step.questionText, step.questionId, questions)}
                  </p>
                  <p className="m-0 text-ui text-ink">
                    {dialogAnswerLabel(questions, step.questionId, step.answerId, step.answerLabel)}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 m-0 text-ui text-muted">No answers yet</p>
          )}
        </>
      ) : null}
      <p className="mt-auto pt-3 text-cap text-muted">Это текущее состояние клиента</p>
    </div>
  );
}

export function PultPanel({ projectId, onOpenTab }) {
  const [showOpenTurns, setShowOpenTurns] = useState(false);
  const pult = usePult(projectId, { showOpenTurns });
  const [openBlock, setOpenBlock] = useState(null);
  const [blockTab, setBlockTab] = useState('turn');
  const [openSteps, setOpenSteps] = useState(() => new Set());
  const [clientScreenOpen, setClientScreenOpen] = useState(false);
  const [clientScreenUserId, setClientScreenUserId] = useState('');
  const [jsonOpen, setJsonOpen] = useState(false);
  const selectedReady = pult.selected?.id === pult.selectedId ? pult.selected : null;
  const highlight = useMemo(() => highlightForTurn(selectedReady), [selectedReady]);
  const selectedTurn = selectedReady || pult.turns.find((item) => item.id === pult.selectedId) || null;
  const block = openBlock ? pultBlockByCode(openBlock) : null;
  const shownTurns = useMemo(
    () => visibleTurns(pult.turns, showOpenTurns),
    [pult.turns, showOpenTurns],
  );
  const onlyOpenTurns = pult.turns.length > 0 && shownTurns.length === 0;

  useEffect(() => {
    setOpenSteps(new Set());
    setJsonOpen(false);
  }, [pult.selectedId]);

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && jsonOpen) {
        event.preventDefault();
        setJsonOpen(false);
        return;
      }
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
      const nextId = neighborTurnId(shownTurns, pult.selectedId, direction);
      if (nextId) pult.select(nextId);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clientScreenOpen, jsonOpen, openBlock, pult, shownTurns]);

  function openClientScreen(forTurn) {
    if (forTurn) {
      const info = clientLogin(forTurn.userId, pult.users);
      setClientScreenUserId(info.test && !info.deleted ? forTurn.userId : '');
    } else {
      setClientScreenUserId('');
    }
    setClientScreenOpen(true);
  }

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

  const questionText = selectedReady ? turnQuestionText(selectedReady, pult.questions) : '';
  const answerText = selectedReady ? turnAnswerText(selectedReady, pult.questions) : '';
  const saw = selectedReady ? clientSaw(selectedReady, pult.questions) : null;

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
          onClick={() => {
            if (clientScreenOpen) setClientScreenOpen(false);
            else openClientScreen(null);
          }}
        >
          <PhoneIcon />
        </Button>
        <Button
          kind="secondary"
          className="px-2"
          title={showOpenTurns ? 'Hide open turns' : 'Show open turns'}
          aria-label={showOpenTurns ? 'Hide open turns' : 'Show open turns'}
          aria-pressed={showOpenTurns}
          onClick={() => setShowOpenTurns((value) => !value)}
        >
          <EyeIcon />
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
          <div className="min-w-0 rounded-card border border-line bg-white p-2">
            {shownTurns.length ? (
              <>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {shownTurns.map((turn) => (
                    <li key={turn.id}>
                      <TurnListRow
                        turn={turn}
                        questions={pult.questions}
                        users={pult.users}
                        active={turn.id === pult.selectedId}
                        onSelect={() => pult.select(turn.id)}
                      />
                    </li>
                  ))}
                </ul>
                {pult.hasMore ? (
                  <div className="mt-3.5 px-1">
                    <Button kind="secondary" disabled={pult.loadingMore} onClick={() => pult.loadMore()}>
                      {pult.loadingMore ? 'Loading…' : 'Load more'}
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="m-0 px-2 py-2 text-ui text-muted">
                {onlyOpenTurns ? 'Пока только открытия чата' : 'No turns yet'}
              </p>
            )}
          </div>

          <div className="min-w-0 rounded-card border border-line bg-white p-3.5">
            {block ? (
              <BlockPage
                block={block}
                turn={selectedReady}
                questions={pult.questions}
                tab={blockTab}
                onTab={setBlockTab}
                onOpenTab={onOpenTab}
              />
            ) : (
              <>
                {pult.detailError ? (
                  <p className="text-danger" role="alert">{pult.detailError}</p>
                ) : null}
                {selectedReady ? (
                  <>
                    {questionText ? <p className="m-0 text-cap text-muted">{questionText}</p> : null}
                    <div className="mt-1 flex items-start justify-between gap-3">
                      <p className="m-0 font-display text-xl font-semibold text-ink">
                        {answerText || '—'}
                      </p>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          kind="secondary"
                          className="px-2"
                          title="JSON"
                          aria-label="JSON"
                          onClick={() => setJsonOpen(true)}
                        >
                          <JsonIcon />
                        </Button>
                        <Button onClick={() => openClientScreen(selectedReady)}>
                          Ответить
                        </Button>
                      </div>
                    </div>
                    {saw?.reply ? <p className="mt-3 mb-0 whitespace-pre-wrap text-ui text-ink">{saw.reply}</p> : null}
                    {saw?.question ? <p className="mt-2 mb-0 text-ui text-ink">{saw.question}</p> : null}
                    {saw?.done && !saw.question ? <p className="mt-2 mb-0 text-ui text-ink">Диалог закончен</p> : null}
                    {selectedReady.steps?.length ? (
                      <ol className="mt-3 m-0 flex list-none flex-col p-0">
                        {selectedReady.steps.map((step, index) => {
                          const key = `${selectedReady.id}-${step.id}-${index}`;
                          return (
                            <StepRow
                              key={key}
                              step={step}
                              phrase={stepPhrase(step, { questions: pult.questions, turn: selectedReady })}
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
                ) : (
                  <p className="m-0 text-ui text-muted">
                    {onlyOpenTurns ? 'Пока только открытия чата' : 'No turn selected'}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="min-w-0 rounded-card border border-line bg-white p-3.5">
            <ClientColumn
              turn={selectedTurn}
              users={pult.users}
              dialog={pult.clientDialog}
              questions={pult.questions}
              error={pult.clientError}
            />
          </div>
        </div>
      ) : (
        <p className="text-ui text-muted">No turns yet</p>
      )}
      {jsonOpen && selectedReady ? (
        <Dialog title="JSON" onClose={() => setJsonOpen(false)}>
          <pre className="mt-2 max-h-96 overflow-auto rounded-ctl border border-line bg-cream p-2 font-mono text-cap text-ink">
            {JSON.stringify(selectedReady, null, 2)}
          </pre>
        </Dialog>
      ) : null}
      <ClientScreenWindow
        projectId={projectId}
        open={clientScreenOpen}
        initialUserId={clientScreenUserId}
        onClose={() => setClientScreenOpen(false)}
        onTurn={() => pult.followNewest()}
      />
    </div>
  );
}

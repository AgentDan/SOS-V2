import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { BoardDiagram } from './BoardDiagram.jsx';
import { ClientScreenWindow } from './ClientScreenWindow.jsx';
import { HubSidePanel } from './HubSidePanel.jsx';
import { useHub } from '../hooks/useHub.js';
import {
  answeredQuestionIds,
  answersProgress,
  canStepBack,
  clientLogin,
  filterHubQuestions,
  isTypingTarget,
  neighborQuestionId,
  hubClientChoices,
  questionAnswerOptions,
  questionById,
  questionLineText,
  turnAnswerText,
  turnQuestionText,
} from '../model/hub.js';

function PhoneIcon() {
  return (
    <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M5.2 2.5h5.6c.6 0 1 .4 1 1v9c0 .6-.4 1-1 1H5.2c-.6 0-1-.4-1-1v-9c0-.6.4-1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M7 12.2h2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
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

function PersonIcon() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="5.2" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.4 13.2c.6-2.4 2.3-3.6 4.6-3.6s4 1.2 4.6 3.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function QuestionList({
  questions,
  visible,
  selectedId,
  answeredIds,
  currentId,
  onSelect,
}) {
  const numbers = new Map(questions.map((question, index) => [question.id, index + 1]));

  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {visible.map((question, index) => {
        const text = questionLineText(question);
        const selected = question.id === selectedId;
        const answered = answeredIds.has(question.id);
        const current = question.id === currentId;
        const previous = visible[index - 1];
        const split = previous && previous.phase !== question.phase;
        return (
          <li key={question.id}>
            {split ? <div className="mx-2 my-1 border-t border-line" /> : null}
            <button
              type="button"
              title={text}
              className={`flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-ctl border-0 px-2 py-1 text-left ${selected ? 'bg-sand' : 'bg-transparent hover:bg-hover'}`}
              onClick={() => onSelect(question.id)}
            >
              <span className="w-5 shrink-0 text-cap text-muted">{numbers.get(question.id) || ''}</span>
              <span className={`min-w-0 flex-1 truncate text-ui text-ink ${current ? 'font-semibold' : ''}`}>
                {text}
              </span>
              {answered ? (
                <span className="size-1.5 shrink-0 rounded-full bg-ember" aria-label="Отвечен" />
              ) : (
                <span className="size-1.5 shrink-0" />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ClientPicker({ clients, users, selectedId, onSelect }) {
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selected = clients.find((client) => client.id === selectedId) || null;
  const info = selected ? clientLogin(selected.id, users) : null;
  const login = selected
    ? (info.deleted ? (selected.login || info.login) : info.login)
    : '';
  const test = Boolean(selected && (info.test || selected.test === true));

  useEffect(() => {
    if (!open) return undefined;
    const index = Math.max(0, clients.findIndex((client) => client.id === selectedId));
    setActiveIndex(index);
    function onDoc(event) {
      if (rootRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    listRef.current?.focus();
    return () => document.removeEventListener('mousedown', onDoc);
  }, [clients, open, selectedId]);

  function choose(id) {
    onSelect(id);
    setOpen(false);
  }

  function onButtonKey(event) {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setOpen(true);
    }
  }

  function onListKey(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((value) => Math.min(clients.length - 1, value + 1));
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((value) => Math.max(0, value - 1));
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const client = clients[activeIndex];
      if (client) choose(client.id);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="flex h-9 w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-ctl border border-line bg-white px-2 text-left hover:bg-hover"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={!clients.length}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={onButtonKey}
      >
        <PersonIcon />
        <span className="min-w-0 flex-1 truncate text-ui text-ink">
          {clients.length ? (login || 'Клиент') : 'Нет клиентов'}
        </span>
        {test ? <span className="shrink-0 text-cap text-muted">test</span> : null}
        <svg className="size-3.5 shrink-0" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      {open && clients.length ? (
        <ul
          ref={listRef}
          className="absolute top-[calc(100%+4px)] right-0 left-0 z-20 m-0 max-h-56 list-none overflow-auto rounded-card border border-line bg-white p-1 shadow-sm"
          role="listbox"
          tabIndex={0}
          onKeyDown={onListKey}
        >
          {clients.map((client, index) => {
            const item = clientLogin(client.id, users);
            const name = item.deleted ? (client.login || item.login) : item.login;
            const active = client.id === selectedId;
            return (
              <li key={client.id} role="option" aria-selected={active}>
                <button
                  type="button"
                  className={`flex w-full cursor-pointer items-center gap-2 rounded-ctl border-0 px-2 py-1.5 text-left ${index === activeIndex || active ? 'bg-sand' : 'bg-transparent hover:bg-hover'}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(client.id)}
                >
                  <span className="min-w-0 flex-1 truncate text-ui text-ink">{name}</span>
                  {item.test || client.test === true ? (
                    <span className="text-cap text-muted">test</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function HubPanel({ projectId, onOpenTab }) {
  const hub = useHub(projectId);
  const [query, setQuery] = useState('');
  const [openBlock, setOpenBlock] = useState(null);
  const [hoverPair, setHoverPair] = useState(null);
  const [clientScreenOpen, setClientScreenOpen] = useState(false);
  const [clientScreenUserId, setClientScreenUserId] = useState('');
  const [jsonOpen, setJsonOpen] = useState(false);
  const [steppingBack, setSteppingBack] = useState(false);
  const [stepBackError, setStepBackError] = useState('');
  const [screenRevision, setScreenRevision] = useState(0);
  const selectedReady = hub.selected?.id === hub.turnId ? hub.selected : null;
  const visibleQuestions = useMemo(
    () => filterHubQuestions(hub.questions, query),
    [hub.questions, query],
  );
  const selectedQuestion = questionById(hub.questions, hub.questionId);
  const answeredIds = useMemo(() => answeredQuestionIds(hub.clientDialog), [hub.clientDialog]);
  const progress = answersProgress(hub.clientDialog, hub.questions);
  const progressTitle = `Ответов ${progress.answered} из ${progress.total}`;
  const progressWidth = progress.total ? Math.round((progress.answered / progress.total) * 100) : 0;
  const clients = useMemo(
    () => hubClientChoices(hub.users, projectId, hub.turns),
    [hub.users, projectId, hub.turns],
  );
  const selectedClient = clientLogin(hub.clientId, hub.users);
  const currentQuestionId = hub.clientDialog?.current?.id || '';
  const showStepBack = Boolean(hub.clientId && selectedClient.test && !selectedClient.deleted);
  const stepBackEnabled = canStepBack({
    test: selectedClient.test,
    deleted: selectedClient.deleted,
    dialog: hub.clientDialog,
  }) && !steppingBack;
  const canAnswer = Boolean(
    hub.clientId
    && selectedClient.test
    && !selectedClient.deleted
    && currentQuestionId
    && currentQuestionId === hub.questionId,
  );

  useEffect(() => {
    setJsonOpen(false);
  }, [hub.turnId, hub.questionId]);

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
      if (event.target?.closest?.('[role="listbox"], [aria-haspopup="listbox"]')) return;
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const nextId = neighborQuestionId(visibleQuestions, hub.questionId, direction);
      if (nextId) hub.selectQuestion(nextId);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clientScreenOpen, jsonOpen, openBlock, hub, visibleQuestions]);

  function openClientScreen(userId) {
    setClientScreenUserId(userId || '');
    setClientScreenOpen(true);
  }

  function toggleBlock(code) {
    setOpenBlock((current) => (current === code ? null : code));
    setHoverPair(null);
  }

  function selectNeighbor(code) {
    if (!code || code === 'клиент') return;
    setOpenBlock(code);
    setHoverPair(null);
  }

  if (hub.loading) {
    return <p className="text-sm text-muted" role="status">Loading…</p>;
  }

  if (hub.error && !hub.turns.length && !hub.questions.length) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{hub.error}</p>
        <Button kind="secondary" onClick={() => hub.reload()}>Try again</Button>
      </div>
    );
  }

  const questionText = selectedReady ? turnQuestionText(selectedReady, hub.questions) : '';
  const answerText = selectedReady ? turnAnswerText(selectedReady, hub.questions) : '';
  const emptyQuestionText = selectedQuestion ? questionLineText(selectedQuestion) : '';
  const emptyOptions = selectedQuestion ? questionAnswerOptions(selectedQuestion) : [];
  const lineTitle = [questionText || emptyQuestionText, answerText].filter(Boolean).join(' · ');

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {hub.error ? (
        <p className="mb-2 shrink-0 text-danger" role="alert">{hub.error}</p>
      ) : null}
      {stepBackError ? (
        <p className="mb-2 shrink-0 text-danger" role="alert">{stepBackError}</p>
      ) : null}

      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-3 overflow-hidden min-[900px]:grid-cols-[216px_minmax(0,1fr)_264px]">
        <div className="relative flex min-h-0 min-w-0 flex-col border-line min-[900px]:border-r min-[900px]:pr-3">
          <ClientPicker
            clients={clients}
            users={hub.users}
            selectedId={hub.clientId}
            onSelect={hub.selectClient}
          />
          {hub.clientError ? (
            <p className="mt-1 mb-0 text-cap text-danger" role="alert">{hub.clientError}</p>
          ) : null}
          <div
            className="mt-2 h-[3px] overflow-hidden bg-sand"
            title={progressTitle}
            role="progressbar"
            aria-label={progressTitle}
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.answered}
          >
            <div className="h-full bg-ember" style={{ width: `${progressWidth}%` }} />
          </div>
          {hub.questions.length > 15 ? (
            <div className="mt-2">
              <TextInput
                aria-label="Поиск"
                placeholder="Поиск"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          ) : null}
          <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
            {visibleQuestions.length ? (
              <QuestionList
                questions={hub.questions}
                visible={visibleQuestions}
                selectedId={hub.questionId}
                answeredIds={answeredIds}
                currentId={currentQuestionId}
                onSelect={hub.selectQuestion}
              />
            ) : (
              <p className="m-0 px-2 py-2 text-ui text-muted">Нет вопросов</p>
            )}
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col border-line min-[900px]:border-r min-[900px]:pr-3">
          {hub.detailError ? (
            <p className="shrink-0 text-danger" role="alert">{hub.detailError}</p>
          ) : null}
          <div className="flex h-9 shrink-0 items-center gap-2">
            <div className="flex min-w-0 flex-1 items-baseline gap-2 overflow-hidden" title={lineTitle}>
              {selectedReady ? (
                <>
                  {questionText ? (
                    <span className="min-w-0 truncate text-ui text-muted">{questionText}</span>
                  ) : null}
                  <span className="min-w-0 truncate text-base font-semibold text-ink">
                    {answerText || '—'}
                  </span>
                </>
              ) : selectedQuestion ? (
                <span className="min-w-0 truncate text-base font-semibold text-ink">{emptyQuestionText}</span>
              ) : (
                <span className="text-ui text-muted">Выберите вопрос</span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {canAnswer ? (
                <Button className="hub-compact-btn" onClick={() => openClientScreen(hub.clientId)}>Ответить</Button>
              ) : null}
              {selectedReady ? (
                <Button
                  kind="secondary"
                  className="hub-compact-btn px-2"
                  title="JSON"
                  aria-label="JSON"
                  onClick={() => setJsonOpen(true)}
                >
                  <JsonIcon />
                </Button>
              ) : null}
              <Button
                kind="secondary"
                className="hub-compact-btn px-2"
                title="Client screen"
                aria-label="Client screen"
                aria-pressed={clientScreenOpen}
                onClick={() => {
                  if (clientScreenOpen) setClientScreenOpen(false);
                  else openClientScreen(selectedClient.test && !selectedClient.deleted ? hub.clientId : '');
                }}
              >
                <PhoneIcon />
              </Button>
              {showStepBack ? (
                <Button
                  kind="secondary"
                  className="hub-compact-btn"
                  title="Отменить последний ответ тестового клиента"
                  aria-label="Step back"
                  disabled={!stepBackEnabled}
                  onClick={async () => {
                    if (!stepBackEnabled) return;
                    setSteppingBack(true);
                    setStepBackError('');
                    try {
                      await hub.stepBack();
                      setScreenRevision((value) => value + 1);
                    } catch (err) {
                      setStepBackError(err.message || 'Не удалось отменить ответ');
                    } finally {
                      setSteppingBack(false);
                    }
                  }}
                >
                  Step back
                </Button>
              ) : null}
              <Button
                kind="secondary"
                className="hub-compact-btn px-2"
                title="Refresh"
                aria-label="Refresh"
                onClick={() => hub.reload()}
              >
                <RefreshIcon />
              </Button>
            </div>
          </div>

          {selectedQuestion ? (
            <BoardDiagram
              turn={selectedReady}
              questions={hub.questions}
              selectedCode={openBlock}
              hoverPair={hoverPair}
              onSelect={toggleBlock}
            />
          ) : (
            <div className="min-h-0 flex-1" />
          )}
        </div>

        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden min-[900px]:pl-0">
          <HubSidePanel
            blockCode={openBlock}
            turn={selectedReady}
            questions={hub.questions}
            selectedQuestion={selectedQuestion}
            emptyOptions={emptyOptions}
            onClose={() => setOpenBlock(null)}
            onOpenTab={onOpenTab}
            onSelectBlock={selectNeighbor}
            onHoverPair={setHoverPair}
          />
        </div>
      </div>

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
        revision={screenRevision}
        onClose={() => setClientScreenOpen(false)}
        onTurn={() => hub.followNewest()}
      />
    </div>
  );
}

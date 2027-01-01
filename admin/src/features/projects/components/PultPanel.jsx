import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { BlockDiagram } from './BlockDiagram.jsx';
import { BoardDiagram } from './BoardDiagram.jsx';
import { ClientScreenWindow } from './ClientScreenWindow.jsx';
import { usePult } from '../hooks/usePult.js';
import {
  answeredQuestionIds,
  answersProgress,
  clientLogin,
  clientSaw,
  filterPultQuestions,
  isTypingTarget,
  neighborQuestionId,
  pultClientChoices,
  questionAnswerOptions,
  questionById,
  questionLineText,
  turnAnswerText,
  turnQuestionText,
} from '../model/pult.js';
import { pultBlockByCode } from '../blocks/index.js';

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
              className={`flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-ctl border-0 px-2 py-1.5 text-left ${selected ? 'bg-sand' : 'bg-transparent hover:bg-hover'}`}
              onClick={() => onSelect(question.id)}
            >
              <span className={`min-w-0 flex-1 truncate text-ui text-ink ${current ? 'font-semibold' : ''}`}>
                {`${numbers.get(question.id) || ''} ${text}`.trim()}
              </span>
              {answered ? (
                <span className="shrink-0 text-ui text-ember" aria-label="Отвечен">·</span>
              ) : (
                <span className="shrink-0 text-ui text-muted"> </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ClientList({ clients, users, selectedId, onSelect }) {
  if (!clients.length) {
    return <p className="m-0 text-ui text-muted">Нет клиентов проекта</p>;
  }

  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {clients.map((client) => {
        const info = clientLogin(client.id, users);
        const login = info.deleted ? (client.login || info.login) : info.login;
        const active = client.id === selectedId;
        return (
          <li key={client.id}>
            <button
              type="button"
              className={`flex w-full cursor-pointer items-center gap-2 rounded-ctl border-0 px-2.5 py-2 text-left ${active ? 'bg-sand' : 'bg-transparent hover:bg-hover'}`}
              onClick={() => onSelect(client.id)}
            >
              <span className="min-w-0 flex-1 truncate text-ui text-ink">{login}</span>
              {info.test || client.test === true ? (
                <span className="text-cap text-muted">test</span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ClientSaw({ saw }) {
  if (!saw) return null;
  return (
    <div className="mt-3">
      {saw.reply ? <p className="m-0 whitespace-pre-wrap text-ui text-ink">{saw.reply}</p> : null}
      {saw.question ? <p className="mt-2 mb-0 text-ui text-ink">{saw.question}</p> : null}
      {saw.done && !saw.question ? <p className="mt-2 mb-0 text-ui text-ink">Диалог закончен</p> : null}
    </div>
  );
}

export function PultPanel({ projectId, onOpenTab }) {
  const pult = usePult(projectId);
  const [query, setQuery] = useState('');
  const [openBlock, setOpenBlock] = useState(null);
  const [clientScreenOpen, setClientScreenOpen] = useState(false);
  const [clientScreenUserId, setClientScreenUserId] = useState('');
  const [jsonOpen, setJsonOpen] = useState(false);
  const selectedReady = pult.selected?.id === pult.turnId ? pult.selected : null;
  const block = openBlock ? pultBlockByCode(openBlock) : null;
  const visibleQuestions = useMemo(
    () => filterPultQuestions(pult.questions, query),
    [pult.questions, query],
  );
  const selectedQuestion = questionById(pult.questions, pult.questionId);
  const answeredIds = useMemo(() => answeredQuestionIds(pult.clientDialog), [pult.clientDialog]);
  const progress = answersProgress(pult.clientDialog, pult.questions);
  const progressTitle = `Ответов ${progress.answered} из ${progress.total}`;
  const progressWidth = progress.total ? Math.round((progress.answered / progress.total) * 100) : 0;
  const clients = useMemo(
    () => pultClientChoices(pult.users, projectId, pult.turns),
    [pult.users, projectId, pult.turns],
  );
  const selectedClient = clientLogin(pult.clientId, pult.users);
  const currentQuestionId = pult.clientDialog?.current?.id || '';
  const canAnswer = Boolean(
    pult.clientId
    && selectedClient.test
    && !selectedClient.deleted
    && currentQuestionId
    && currentQuestionId === pult.questionId,
  );

  useEffect(() => {
    setJsonOpen(false);
    setOpenBlock(null);
  }, [pult.turnId, pult.questionId]);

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
      const nextId = neighborQuestionId(visibleQuestions, pult.questionId, direction);
      if (nextId) pult.selectQuestion(nextId);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clientScreenOpen, jsonOpen, openBlock, pult, visibleQuestions]);

  function openClientScreen(userId) {
    setClientScreenUserId(userId || '');
    setClientScreenOpen(true);
  }

  function toggleBlock(code) {
    setOpenBlock((current) => (current === code ? null : code));
  }

  if (pult.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (pult.error && !pult.turns.length && !pult.questions.length) {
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
  const emptyQuestionText = selectedQuestion ? questionLineText(selectedQuestion) : '';
  const emptyOptions = selectedQuestion ? questionAnswerOptions(selectedQuestion) : [];

  return (
    <div className="mt-3.5 min-w-0 overflow-x-hidden">
      <div className="mb-3 flex min-w-0 flex-wrap items-center justify-end gap-1">
        <Button
          kind="secondary"
          className="px-2"
          title="Client screen"
          aria-label="Client screen"
          aria-pressed={clientScreenOpen}
          onClick={() => {
            if (clientScreenOpen) setClientScreenOpen(false);
            else openClientScreen(selectedClient.test && !selectedClient.deleted ? pult.clientId : '');
          }}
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

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,16rem)]">
        <div className="min-w-0 rounded-card border border-line bg-white p-2">
          <TextInput
            aria-label="Поиск"
            placeholder="Поиск"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div
            className="mt-2 h-1 overflow-hidden bg-sand"
            title={progressTitle}
            role="progressbar"
            aria-label={progressTitle}
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.answered}
          >
            <div className="h-full bg-ember" style={{ width: `${progressWidth}%` }} />
          </div>
          <div className="mt-2">
            {visibleQuestions.length ? (
              <QuestionList
                questions={pult.questions}
                visible={visibleQuestions}
                selectedId={pult.questionId}
                answeredIds={answeredIds}
                currentId={currentQuestionId}
                onSelect={pult.selectQuestion}
              />
            ) : (
              <p className="m-0 px-2 py-2 text-ui text-muted">Нет вопросов</p>
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-card border border-line bg-white p-3.5">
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
                  {canAnswer ? (
                    <Button onClick={() => openClientScreen(pult.clientId)}>Ответить</Button>
                  ) : null}
                </div>
              </div>
            </>
          ) : selectedQuestion ? (
            <div>
              <div className="flex items-start justify-between gap-3">
                <p className="m-0 font-display text-xl font-semibold text-ink">{emptyQuestionText}</p>
                {canAnswer ? (
                  <Button onClick={() => openClientScreen(pult.clientId)}>Ответить</Button>
                ) : null}
              </div>
              {emptyOptions.length ? (
                <ul className="mt-3 mb-0 flex list-none flex-col gap-1 p-0">
                  {emptyOptions.map((option) => (
                    <li key={option.id} className="text-cap text-muted">{option.label}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : (
            <p className="m-0 text-ui text-muted">Выберите вопрос</p>
          )}

          {selectedQuestion ? (
            <div className="mt-4">
              <BoardDiagram
                turn={selectedReady}
                questions={pult.questions}
                selectedCode={openBlock}
                onSelect={toggleBlock}
              />
            </div>
          ) : null}

          {block ? (
            <div className="mt-4">
              <BlockDiagram
                block={block}
                turn={selectedReady}
                questions={pult.questions}
                onOpenTab={onOpenTab}
              />
            </div>
          ) : (
            <ClientSaw saw={saw} />
          )}
        </div>

        <div className="min-w-0 rounded-card border border-line bg-white p-3.5">
          {pult.clientError ? <p className="mb-2 text-ui text-danger" role="alert">{pult.clientError}</p> : null}
          <ClientList
            clients={clients}
            users={pult.users}
            selectedId={pult.clientId}
            onSelect={pult.selectClient}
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
        onClose={() => setClientScreenOpen(false)}
        onTurn={() => pult.followNewest()}
      />
    </div>
  );
}

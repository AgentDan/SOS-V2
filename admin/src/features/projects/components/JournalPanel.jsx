import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { useJournal } from '../hooks/useJournal.js';
import {
  formatJournalTime,
  inputLabel,
  resultLabel,
  understoodLabel,
} from '../model/journal.js';

function Count({ label, value }) {
  return (
    <div className="rounded-card border border-line bg-white px-3.5 py-3">
      <p className="m-0 text-cap text-muted">{label}</p>
      <p className="mt-1 font-display text-xl font-semibold text-ink">{value}</p>
    </div>
  );
}

function EmptyRow({ cols, text }) {
  return (
    <tr>
      <Td colSpan={cols} className="text-ui text-muted">{text}</Td>
    </tr>
  );
}

function ConversationDialog({ journal }) {
  if (!journal.openId) return null;
  const title = journal.conversation?.login || 'Conversation';

  return (
    <Dialog title={title} onClose={() => journal.close()}>
      {journal.detailLoading ? (
        <p className="text-sm text-muted" role="status">Loading…</p>
      ) : null}
      {journal.detailError ? (
        <p className="text-danger" role="alert">{journal.detailError}</p>
      ) : null}
      {journal.conversation ? (
        <ol className="mt-2 grid max-h-[60vh] list-none gap-3 overflow-auto p-0">
          {(journal.conversation.turns || []).map((turn) => (
            <li key={turn.n} className="rounded-ctl border border-line px-3 py-2">
              <p className="m-0 text-cap font-semibold text-muted">Turn {turn.n}</p>
              {turn.reply ? <p className="mt-1 text-ui text-ink">{turn.reply}</p> : null}
              {turn.question ? <p className="mt-1 text-ui text-ink">{turn.question}</p> : null}
              {turn.input ? (
                <p className="mt-2 text-ui text-ink">
                  {turn.input === 'text' ? `"${turn.text ?? ''}"` : (turn.answerLabel || '')}
                  {inputLabel(turn.input) ? ` · ${inputLabel(turn.input)}` : ''}
                  {` · ${understoodLabel(turn.understood)}`}
                </p>
              ) : (
                <p className="mt-2 text-ui text-muted">{understoodLabel(turn.understood)}</p>
              )}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="mt-4">
        <Button kind="secondary" onClick={() => journal.close()}>Close</Button>
      </div>
    </Dialog>
  );
}

export function JournalPanel({ projectId }) {
  const journal = useJournal(projectId);
  const summary = journal.summary || {
    total: 0,
    finished: 0,
    abandoned: 0,
    restarted: 0,
    stoppedAt: [],
    notUnderstood: [],
    answers: [],
  };

  if (journal.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (journal.error && !journal.conversations.length && !journal.summary) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{journal.error}</p>
        <Button kind="secondary" onClick={() => journal.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="mt-3.5">
      {journal.error ? (
        <p className="mb-3 text-danger" role="alert">{journal.error}</p>
      ) : null}

      <div className="mb-3.5 flex justify-end">
        <Button kind="secondary" onClick={() => journal.reload()}>Refresh</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Count label="Total" value={summary.total} />
        <Count label="Finished" value={summary.finished} />
        <Count label="Abandoned" value={summary.abandoned} />
        <Count label="Restarted" value={summary.restarted} />
      </div>

      <h3 className="mt-5 mb-2 font-display text-base font-semibold">Where clients stop</h3>
      <Table>
        <thead>
          <tr>
            <Th>Question</Th>
            <Th>Count</Th>
          </tr>
        </thead>
        <tbody>
          {summary.stoppedAt?.length ? summary.stoppedAt.map((row) => (
            <tr key={row.questionId || 'none'}>
              <Td>{row.questionId || '—'}</Td>
              <Td>{row.count}</Td>
            </tr>
          )) : <EmptyRow cols="2" text="None" />}
        </tbody>
      </Table>

      <h3 className="mt-5 mb-2 font-display text-base font-semibold">Not understood</h3>
      <Table>
        <thead>
          <tr>
            <Th>Question</Th>
            <Th>Text</Th>
            <Th>Count</Th>
          </tr>
        </thead>
        <tbody>
          {summary.notUnderstood?.length ? summary.notUnderstood.map((row, index) => (
            <tr key={`${row.questionId}-${row.text}-${index}`}>
              <Td>{row.questionId || '—'}</Td>
              <Td>{row.text}</Td>
              <Td>{row.count}</Td>
            </tr>
          )) : <EmptyRow cols="3" text="None" />}
        </tbody>
      </Table>

      <h3 className="mt-5 mb-2 font-display text-base font-semibold">Chosen answers</h3>
      <Table>
        <thead>
          <tr>
            <Th>Question</Th>
            <Th>Answer</Th>
            <Th>Count</Th>
          </tr>
        </thead>
        <tbody>
          {summary.answers?.length ? summary.answers.map((row) => (
            <tr key={`${row.questionId}-${row.answerId}`}>
              <Td>{row.questionId || '—'}</Td>
              <Td>{row.answerLabel || row.answerId || '—'}</Td>
              <Td>{row.count}</Td>
            </tr>
          )) : <EmptyRow cols="3" text="None" />}
        </tbody>
      </Table>

      <h3 className="mt-5 mb-2 font-display text-base font-semibold">Conversations</h3>
      <Table>
        <thead>
          <tr>
            <Th>Date</Th>
            <Th>Client</Th>
            <Th>Language</Th>
            <Th>Result</Th>
            <Th>Reached</Th>
            <Th>Answers</Th>
            <Th>Not understood</Th>
          </tr>
        </thead>
        <tbody>
          {journal.conversations.length ? (
            journal.conversations.map((item) => (
              <tr
                key={item.id}
                className="cursor-pointer"
                onClick={() => journal.open(item.id)}
              >
                <Td>{formatJournalTime(item.startedAt)}</Td>
                <Td>{item.login}</Td>
                <Td>{item.lang}</Td>
                <Td>{resultLabel(item.status)}</Td>
                <Td>{item.reachedQuestionId || '—'}</Td>
                <Td>{item.answered}</Td>
                <Td>{item.notUnderstood}</Td>
              </tr>
            ))
          ) : (
            <EmptyRow cols="7" text="No conversations yet" />
          )}
        </tbody>
      </Table>
      {journal.hasMore ? (
        <div className="mt-3.5">
          <Button kind="secondary" disabled={journal.loadingMore} onClick={() => journal.loadMore()}>
            {journal.loadingMore ? 'Loading…' : 'Load more'}
          </Button>
        </div>
      ) : null}

      <ConversationDialog journal={journal} />
    </div>
  );
}

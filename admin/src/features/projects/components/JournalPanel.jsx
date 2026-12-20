import { Button } from '../../../shared/ui/Button.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { useJournal } from '../hooks/useJournal.js';
import { formatJournalTime } from '../model/journal.js';

export function JournalPanel({ projectId }) {
  const list = useJournal(projectId);

  if (list.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (list.error && !list.entries.length) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{list.error}</p>
        <Button kind="secondary" onClick={() => list.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="mt-3.5">
      {list.error ? (
        <p className="mb-3 text-danger" role="alert">{list.error}</p>
      ) : null}
      <Table>
        <thead>
          <tr>
            <Th>Time</Th>
            <Th>Kind</Th>
            <Th>Summary</Th>
          </tr>
        </thead>
        <tbody>
          {list.entries.length ? (
            list.entries.map((entry) => (
              <tr key={entry.id}>
                <Td>{formatJournalTime(entry.at)}</Td>
                <Td>{entry.kind}</Td>
                <Td>{entry.summary}</Td>
              </tr>
            ))
          ) : (
            <tr>
              <Td colSpan="3" className="text-ui text-muted">
                No entries yet
              </Td>
            </tr>
          )}
        </tbody>
      </Table>
      {list.hasMore ? (
        <div className="mt-3.5">
          <Button kind="secondary" disabled={list.loadingMore} onClick={() => list.loadMore()}>
            {list.loadingMore ? 'Loading…' : 'Load more'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

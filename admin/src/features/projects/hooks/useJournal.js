import { useCallback, useEffect, useState } from 'react';
import { listJournal } from '../api/journal.api.js';
import { mergeJournalPages } from '../model/journal.js';

export function useJournal(projectId) {
  const [entries, setEntries] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    try {
      const data = await listJournal(projectId, { limit: 50 });
      setEntries(data?.entries || []);
      setHasMore(data?.hasMore === true);
    } catch (err) {
      setEntries([]);
      setHasMore(false);
      setError(err.message || 'Could not load the journal');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    entries,
    hasMore,
    loading,
    loadingMore,
    error,
    reload: load,
    loadMore: async () => {
      if (!projectId || !hasMore || loadingMore || !entries.length) return;
      setLoadingMore(true);
      setError('');
      try {
        const data = await listJournal(projectId, {
          limit: 50,
          before: entries[entries.length - 1].at,
        });
        const merged = mergeJournalPages(entries, data);
        setEntries(merged.entries);
        setHasMore(merged.hasMore);
      } catch (err) {
        setError(err.message || 'Could not load the journal');
      } finally {
        setLoadingMore(false);
      }
    },
  };
}

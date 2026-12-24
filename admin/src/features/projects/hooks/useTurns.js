import { useCallback, useEffect, useState } from 'react';
import { getTurn, listTurns } from '../api/turns.api.js';
import { mergeTurnPages } from '../model/turns.js';

export function useTurns(projectId) {
  const [turns, setTurns] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    try {
      const data = await listTurns(projectId, { limit: 50 });
      const nextTurns = data?.turns || [];
      setTurns(nextTurns);
      setHasMore(data?.hasMore === true);
      setSelectedId((current) => {
        if (current && nextTurns.some((item) => item.id === current)) return current;
        return nextTurns[0]?.id || null;
      });
    } catch (err) {
      setTurns([]);
      setHasMore(false);
      setSelectedId(null);
      setSelected(null);
      setError(err.message || 'Could not load turns');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!projectId || !selectedId) {
      setSelected(null);
      setDetailError('');
      setDetailLoading(false);
      return undefined;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError('');
    getTurn(projectId, selectedId)
      .then((record) => {
        if (!cancelled) setSelected(record);
      })
      .catch((err) => {
        if (!cancelled) {
          setSelected(null);
          setDetailError(err.message || 'Could not load the turn');
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [projectId, selectedId]);

  return {
    turns,
    hasMore,
    loading,
    loadingMore,
    error,
    selectedId,
    selected,
    detailLoading,
    detailError,
    select: setSelectedId,
    reload: load,
    loadMore: async () => {
      if (!projectId || !hasMore || loadingMore || !turns.length) return;
      setLoadingMore(true);
      setError('');
      try {
        const data = await listTurns(projectId, {
          limit: 50,
          before: turns[turns.length - 1].at,
        });
        const merged = mergeTurnPages(turns, data);
        setTurns(merged.turns);
        setHasMore(merged.hasMore);
      } catch (err) {
        setError(err.message || 'Could not load turns');
      } finally {
        setLoadingMore(false);
      }
    },
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { getTurn, listTurns } from '../api/turns.api.js';
import { getPultDialogue, getPultUserDialog, listPultUsers } from '../api/pult.api.js';
import { mergeTurnPages } from '../model/turns.js';
import { mergeNewTurns, nextSelectedTurnId, visibleTurns } from '../model/pult.js';

const POLL_MS = 3000;

export function usePult(projectId, { showOpenTurns = false } = {}) {
  const [turns, setTurns] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detailError, setDetailError] = useState('');
  const [users, setUsers] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [clientDialog, setClientDialog] = useState(null);
  const [clientError, setClientError] = useState('');

  const turnsRef = useRef(turns);
  const selectedIdRef = useRef(selectedId);
  const hasMoreRef = useRef(hasMore);
  const loadedMoreRef = useRef(false);
  const listBusyRef = useRef(false);
  const watchingNewestRef = useRef(true);
  const showOpenTurnsRef = useRef(showOpenTurns);

  turnsRef.current = turns;
  selectedIdRef.current = selectedId;
  hasMoreRef.current = hasMore;
  showOpenTurnsRef.current = showOpenTurns;

  const applyList = useCallback((nextTurns, nextHasMore, { watchingNewest } = {}) => {
    setTurns(nextTurns);
    setHasMore(nextHasMore);
    setSelectedId((current) => nextSelectedTurnId({
      turns: visibleTurns(nextTurns, showOpenTurnsRef.current),
      selectedId: current,
      watchingNewest: watchingNewest ?? watchingNewestRef.current,
    }));
  }, []);

  const loadUsersAndQuestions = useCallback(async () => {
    if (!projectId) return;
    try {
      const [usersData, dialogueData] = await Promise.all([
        listPultUsers(),
        getPultDialogue(projectId),
      ]);
      setUsers(Array.isArray(usersData?.users) ? usersData.users : []);
      setQuestions(Array.isArray(dialogueData?.questions) ? dialogueData.questions : []);
    } catch {
      // Keep the last known users and questions; the turn list error is shown separately.
    }
  }, [projectId]);

  const loadInitial = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    loadedMoreRef.current = false;
    watchingNewestRef.current = true;
    try {
      const data = await listTurns(projectId, { limit: 50 });
      const nextTurns = data?.turns || [];
      applyList(nextTurns, data?.hasMore === true, { watchingNewest: true });
      await loadUsersAndQuestions();
    } catch (err) {
      setTurns([]);
      setHasMore(false);
      setSelectedId(null);
      setSelected(null);
      setError(err.message || 'Could not load turns');
    } finally {
      setLoading(false);
    }
  }, [applyList, loadUsersAndQuestions, projectId]);

  const pollTurns = useCallback(async () => {
    if (!projectId || listBusyRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    listBusyRef.current = true;
    try {
      const data = await listTurns(projectId, { limit: 50 });
      const merged = mergeNewTurns(turnsRef.current, data);
      const newestId = visibleTurns(turnsRef.current, showOpenTurnsRef.current)[0]?.id || null;
      const selectedIsNewest = !selectedIdRef.current || selectedIdRef.current === newestId;
      const watchingNewest = watchingNewestRef.current || selectedIsNewest;
      watchingNewestRef.current = watchingNewest;
      const nextHasMore = loadedMoreRef.current ? hasMoreRef.current : data?.hasMore === true;
      applyList(merged, nextHasMore, { watchingNewest });
      await loadUsersAndQuestions();
    } catch (err) {
      setError(err.message || 'Could not load turns');
    } finally {
      listBusyRef.current = false;
    }
  }, [applyList, loadUsersAndQuestions, projectId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    setSelectedId((current) => nextSelectedTurnId({
      turns: visibleTurns(turnsRef.current, showOpenTurns),
      selectedId: current,
      watchingNewest: watchingNewestRef.current,
    }));
  }, [showOpenTurns]);

  useEffect(() => {
    if (!projectId) return undefined;
    const timer = setInterval(() => {
      pollTurns();
    }, POLL_MS);
    function onVisible() {
      if (document.visibilityState === 'visible') pollTurns();
    }
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [pollTurns, projectId]);

  useEffect(() => {
    if (!projectId || !selectedId) {
      setSelected(null);
      setDetailError('');
      return undefined;
    }

    let cancelled = false;
    setDetailError('');
    setSelected((current) => (current?.id === selectedId ? current : null));
    getTurn(projectId, selectedId)
      .then((record) => {
        if (!cancelled) setSelected(record);
      })
      .catch((err) => {
        if (!cancelled) {
          setSelected(null);
          setDetailError(err.message || 'Could not load the turn');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [projectId, selectedId]);

  const selectedUserId = selected?.userId || turns.find((item) => item.id === selectedId)?.userId || null;

  useEffect(() => {
    if (!selectedUserId) {
      setClientDialog(null);
      setClientError('');
      return undefined;
    }
    const known = users.find((item) => item.id === selectedUserId);
    if (users.length && !known) {
      setClientDialog(null);
      setClientError('');
      return undefined;
    }
    if (!known) return undefined;

    let cancelled = false;
    setClientError('');
    getPultUserDialog(selectedUserId)
      .then((record) => {
        if (!cancelled) setClientDialog(record);
      })
      .catch((err) => {
        if (!cancelled) {
          setClientDialog(null);
          setClientError(err.message || 'Could not load the client');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedUserId, users]);

  return {
    turns,
    hasMore,
    loading,
    loadingMore,
    error,
    selectedId,
    selected,
    detailError,
    users,
    questions,
    clientDialog,
    clientError,
    select: (id) => {
      watchingNewestRef.current = visibleTurns(turnsRef.current, showOpenTurnsRef.current)[0]?.id === id;
      setSelectedId(id);
    },
    followNewest: async () => {
      watchingNewestRef.current = true;
      while (listBusyRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      await pollTurns();
    },
    reload: async () => {
      if (listBusyRef.current) return;
      await pollTurns();
      if (projectId && selectedIdRef.current) {
        try {
          const record = await getTurn(projectId, selectedIdRef.current);
          setSelected(record);
        } catch (err) {
          setDetailError(err.message || 'Could not load the turn');
        }
      }
    },
    loadMore: async () => {
      if (!projectId || !hasMore || loadingMore || !turns.length || listBusyRef.current) return;
      listBusyRef.current = true;
      setLoadingMore(true);
      setError('');
      try {
        const data = await listTurns(projectId, {
          limit: 50,
          before: turns[turns.length - 1].at,
        });
        const merged = mergeTurnPages(turns, data);
        loadedMoreRef.current = true;
        setTurns(merged.turns);
        setHasMore(merged.hasMore);
      } catch (err) {
        setError(err.message || 'Could not load turns');
      } finally {
        setLoadingMore(false);
        listBusyRef.current = false;
      }
    },
  };
}

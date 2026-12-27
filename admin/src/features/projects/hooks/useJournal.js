import { useCallback, useEffect, useState } from 'react';
import { getJournalConversation, getJournalSummary, listJournal } from '../api/journal.api.js';
import { mergeJournalPages } from '../model/journal.js';

export function useJournal(projectId) {
  const [conversations, setConversations] = useState([]);
  const [summary, setSummary] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [conversation, setConversation] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    try {
      const [page, nextSummary] = await Promise.all([
        listJournal(projectId, { limit: 50 }),
        getJournalSummary(projectId),
      ]);
      setConversations(page?.conversations || []);
      setHasMore(page?.hasMore === true);
      setSummary(nextSummary || null);
    } catch (err) {
      setConversations([]);
      setHasMore(false);
      setSummary(null);
      setError(err.message || 'Could not load the journal');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!projectId || !openId) {
      setConversation(null);
      setDetailError('');
      setDetailLoading(false);
      return undefined;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError('');
    getJournalConversation(projectId, openId)
      .then((record) => {
        if (!cancelled) setConversation(record);
      })
      .catch((err) => {
        if (!cancelled) {
          setConversation(null);
          setDetailError(err.message || 'Could not load the conversation');
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [projectId, openId]);

  return {
    conversations,
    summary,
    hasMore,
    loading,
    loadingMore,
    error,
    openId,
    conversation,
    detailLoading,
    detailError,
    open: setOpenId,
    close: () => setOpenId(null),
    reload: load,
    loadMore: async () => {
      if (!projectId || !hasMore || loadingMore || !conversations.length) return;
      setLoadingMore(true);
      setError('');
      try {
        const data = await listJournal(projectId, {
          limit: 50,
          before: conversations[conversations.length - 1].startedAt,
        });
        const merged = mergeJournalPages(conversations, data);
        setConversations(merged.conversations);
        setHasMore(merged.hasMore);
      } catch (err) {
        setError(err.message || 'Could not load the journal');
      } finally {
        setLoadingMore(false);
      }
    },
  };
}

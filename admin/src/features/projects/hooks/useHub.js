import { useCallback, useEffect, useRef, useState } from 'react';
import { getTurn, listTurns } from '../api/turns.api.js';
import { getHubDialogue, getHubUserDialog, listHubUsers, stepBackHubUserDialog } from '../api/hub.api.js';
import { mergeTurnPages } from '../model/turns.js';
import {
  currentDialogTurns,
  defaultHubClientId,
  mergeNewTurns,
  newestClientTurn,
  turnsForQuestion,
} from '../model/hub.js';

const POLL_MS = 3000;

async function loadTurnPages(projectId) {
  const first = await listTurns(projectId, { limit: 50 });
  let turns = first?.turns || [];
  let hasMore = first?.hasMore === true;
  while (hasMore && turns.length) {
    const page = await listTurns(projectId, {
      limit: 50,
      before: turns[turns.length - 1].at,
    });
    const merged = mergeTurnPages(turns, page);
    turns = merged.turns;
    hasMore = merged.hasMore;
  }
  return { turns, hasMore: false };
}

export function useHub(projectId) {
  const [turns, setTurns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [users, setUsers] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [clientId, setClientId] = useState('');
  const [questionId, setQuestionId] = useState('');
  const [turnId, setTurnId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detailError, setDetailError] = useState('');
  const [clientDialog, setClientDialog] = useState(null);
  const [clientError, setClientError] = useState('');

  const turnsRef = useRef(turns);
  const usersRef = useRef(users);
  const questionsRef = useRef(questions);
  const clientIdRef = useRef(clientId);
  const questionIdRef = useRef(questionId);
  const turnIdRef = useRef(turnId);
  const listBusyRef = useRef(false);
  const watchingLastRef = useRef(true);
  const pickedClientRef = useRef(false);
  const pickedQuestionRef = useRef(false);
  const dialogRef = useRef(null);
  const dialogClientIdRef = useRef('');

  turnsRef.current = turns;
  usersRef.current = users;
  questionsRef.current = questions;
  clientIdRef.current = clientId;
  questionIdRef.current = questionId;
  turnIdRef.current = turnId;
  dialogRef.current = clientDialog;

  const loadUsersAndQuestions = useCallback(async () => {
    if (!projectId) return;
    try {
      const [usersData, dialogueData] = await Promise.all([
        listHubUsers(),
        getHubDialogue(projectId),
      ]);
      setUsers(Array.isArray(usersData?.users) ? usersData.users : []);
      setQuestions(Array.isArray(dialogueData?.questions) ? dialogueData.questions : []);
    } catch {
      // Keep the last known users and questions; the turn list error is shown separately.
    }
  }, [projectId]);

  const loadClientDialog = useCallback(async (userId) => {
    if (!userId) {
      setClientDialog(null);
      setClientError('');
      return null;
    }
    const known = usersRef.current.find((item) => item.id === userId);
    if (usersRef.current.length && !known) {
      setClientDialog(null);
      setClientError('');
      return null;
    }
    try {
      const record = await getHubUserDialog(userId);
      setClientDialog(record);
      setClientError('');
      return record;
    } catch (err) {
      setClientDialog(null);
      setClientError(err.message || 'Could not load the client');
      return null;
    }
  }, []);

  const applyDefaultQuestion = useCallback((nextTurns, nextClientId, dialog) => {
    if (pickedQuestionRef.current && questionIdRef.current) return;
    const currentId = dialog?.current?.id || '';
    const newest = newestClientTurn(currentDialogTurns(nextTurns, dialog), nextClientId);
    const fromTurn = newest?.summary?.questionId || newest?.questionId || '';
    const nextId = currentId || fromTurn || questionsRef.current[0]?.id || '';
    if (nextId) setQuestionId(nextId);
  }, []);

  const loadInitial = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    watchingLastRef.current = true;
    pickedClientRef.current = false;
    pickedQuestionRef.current = false;
    try {
      const data = await loadTurnPages(projectId);
      setTurns(data.turns);
      await loadUsersAndQuestions();
    } catch (err) {
      setTurns([]);
      setClientId('');
      setQuestionId('');
      setTurnId(null);
      setSelected(null);
      setError(err.message || 'Could not load turns');
    } finally {
      setLoading(false);
    }
  }, [loadUsersAndQuestions, projectId]);

  const pollTurns = useCallback(async ({ reloadMeta = false } = {}) => {
    if (!projectId || listBusyRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible' && !reloadMeta) return;
    listBusyRef.current = true;
    try {
      const data = await listTurns(projectId, { limit: 50 });
      const previousIds = new Set(turnsRef.current.map((item) => item.id));
      const merged = mergeNewTurns(turnsRef.current, data);
      const incoming = (data?.turns || []).filter((item) => item?.id && !previousIds.has(item.id));
      setTurns(merged);

      let dialog = dialogRef.current;
      if (reloadMeta || incoming.length) {
        await loadUsersAndQuestions();
        dialog = await loadClientDialog(clientIdRef.current);
      }

      const selectedClient = clientIdRef.current;
      const currentTurns = currentDialogTurns(merged, dialog);
      const newest = newestClientTurn(currentTurns, selectedClient);
      const newestIncoming = incoming.find((item) => (
        item.userId === selectedClient
        && item.packetType !== 'open'
        && currentTurns.some((turn) => turn.id === item.id)
      ));
      if (watchingLastRef.current && newestIncoming && newest) {
        const nextQuestionId = newest.summary?.questionId || newest.questionId || '';
        if (nextQuestionId) {
          pickedQuestionRef.current = false;
          setQuestionId(nextQuestionId);
        }
        setTurnId(newest.id);
      }
    } catch (err) {
      setError(err.message || 'Could not load turns');
    } finally {
      listBusyRef.current = false;
    }
  }, [loadClientDialog, loadUsersAndQuestions, projectId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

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
    if (pickedClientRef.current && clientId) return;
    const nextId = defaultHubClientId(turns, users, projectId);
    if (nextId && nextId !== clientId) setClientId(nextId);
  }, [clientId, projectId, turns, users]);

  useEffect(() => {
    if (!clientId) {
      dialogClientIdRef.current = '';
      setClientDialog(null);
      setClientError('');
      return undefined;
    }
    if (dialogClientIdRef.current !== clientId) {
      dialogClientIdRef.current = clientId;
      setClientDialog(null);
      setClientError('');
    }
    const known = users.find((item) => item.id === clientId);
    if (users.length && !known) {
      setClientDialog(null);
      setClientError('');
      return undefined;
    }
    if (!known) return undefined;

    let cancelled = false;
    setClientError('');
    getHubUserDialog(clientId)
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
  }, [clientId, users]);

  useEffect(() => {
    applyDefaultQuestion(turns, clientId, clientDialog);
  }, [applyDefaultQuestion, clientDialog, clientId, turns]);

  useEffect(() => {
    if (!questionId) {
      setTurnId(null);
      return;
    }
    const matches = turnsForQuestion(
      currentDialogTurns(turns, clientDialog),
      clientId,
      questionId,
    );
    setTurnId(matches[0]?.id || null);
  }, [clientDialog, clientId, questionId, turns]);

  useEffect(() => {
    if (!projectId || !turnId) {
      setSelected(null);
      setDetailError('');
      return undefined;
    }

    let cancelled = false;
    setDetailError('');
    setSelected((current) => (current?.id === turnId ? current : null));
    getTurn(projectId, turnId)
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
  }, [projectId, turnId]);

  return {
    turns,
    loading,
    error,
    users,
    questions,
    clientId,
    questionId,
    turnId,
    selected,
    detailError,
    clientDialog,
    clientError,
    selectClient: (id) => {
      pickedClientRef.current = true;
      pickedQuestionRef.current = false;
      watchingLastRef.current = true;
      setClientId(id);
      setQuestionId('');
      setTurnId(null);
      setClientDialog(null);
      setClientError('');
    },
    selectQuestion: (id) => {
      pickedQuestionRef.current = true;
      setQuestionId(id);
      const newest = newestClientTurn(
        currentDialogTurns(turnsRef.current, dialogRef.current),
        clientIdRef.current,
      );
      const newestQuestionId = newest?.summary?.questionId || newest?.questionId || '';
      const currentId = dialogRef.current?.current?.id || '';
      watchingLastRef.current = id === newestQuestionId || id === currentId;
      setTurnId(null);
    },
    followNewest: async () => {
      watchingLastRef.current = true;
      pickedQuestionRef.current = false;
      while (listBusyRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      await pollTurns({ reloadMeta: true });
    },
    reload: async () => {
      while (listBusyRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      await pollTurns({ reloadMeta: true });
      if (projectId && turnIdRef.current) {
        try {
          const record = await getTurn(projectId, turnIdRef.current);
          setSelected(record);
        } catch (err) {
          setDetailError(err.message || 'Could not load the turn');
        }
      }
    },
    stepBack: async () => {
      const userId = clientIdRef.current;
      if (!userId || !projectId) return null;
      const result = await stepBackHubUserDialog(userId);
      watchingLastRef.current = true;
      pickedQuestionRef.current = true;
      while (listBusyRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      const data = await loadTurnPages(projectId);
      setTurns(data.turns);
      await loadUsersAndQuestions();
      const dialog = await loadClientDialog(userId);
      const nextQuestionId = result?.questionId || dialog?.current?.id || '';
      if (nextQuestionId) setQuestionId(nextQuestionId);
      setTurnId(null);
      setSelected(null);
      return result;
    },
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  answerTestClient,
  listTestClients,
  resetTestClient,
  startTestClient,
} from '../api/testClients.api.js';
import {
  formAnswer,
  staleQuestionFromError,
  textAnswer,
  turnFromPayload,
} from '../model/clientScreen.js';

export function useClientScreen({ projectId, open, onTurn, initialUserId = '', revision = 0 }) {
  const [clients, setClients] = useState([]);
  const [clientsReady, setClientsReady] = useState(false);
  const [userId, setUserId] = useState('');
  const [lang, setLang] = useState('ru');
  const [reply, setReply] = useState('');
  const [question, setQuestion] = useState(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const busyRef = useRef(false);
  const startedRef = useRef('');
  const onTurnRef = useRef(onTurn);
  onTurnRef.current = onTurn;

  const applyTurn = useCallback((data) => {
    const turn = turnFromPayload(data);
    setReply(turn.reply);
    setQuestion(turn.question);
    setDone(turn.done);
    setError('');
  }, []);

  const run = useCallback(async (work) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const data = await work();
      applyTurn(data);
      await onTurnRef.current?.();
    } catch (err) {
      const stale = staleQuestionFromError(err);
      if (stale) {
        applyTurn(stale);
        await onTurnRef.current?.();
      } else {
        setError(err.message || 'The request could not be completed.');
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [applyTurn]);

  useEffect(() => {
    if (!open || !projectId) {
      startedRef.current = '';
      setClientsReady(false);
      return undefined;
    }
    let cancelled = false;
    setClientsReady(false);
    listTestClients(projectId)
      .then((data) => {
        if (cancelled) return;
        const next = Array.isArray(data?.clients) ? data.clients : [];
        setClients(next);
        setUserId((current) => {
          if (initialUserId && next.some((item) => item.id === initialUserId)) return initialUserId;
          if (current && next.some((item) => item.id === current)) return current;
          return next[0]?.id || '';
        });
        setClientsReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setClients([]);
        setUserId('');
        setClientsReady(true);
        setError(err.message || 'The request could not be completed.');
      });
    return () => {
      cancelled = true;
    };
  }, [initialUserId, open, projectId]);

  useEffect(() => {
    if (!open) {
      startedRef.current = '';
      setReply('');
      setQuestion(null);
      setDone(false);
      setError('');
      setText('');
      return undefined;
    }
    if (initialUserId) setUserId(initialUserId);
  }, [initialUserId, open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    if (!clientsReady || !userId) return undefined;
    const key = `${userId}:${lang}:${revision}`;
    if (startedRef.current === key) return undefined;
    startedRef.current = key;
    run(() => startTestClient(projectId, userId, lang));
    return undefined;
  }, [clientsReady, lang, open, projectId, revision, run, userId]);

  return {
    clients,
    clientsReady,
    userId,
    lang,
    reply,
    question,
    done,
    error,
    busy,
    text,
    setText,
    setUserId,
    setLang,
    sendChoice: (value) => {
      if (!question) return;
      run(() => answerTestClient(projectId, userId, lang, formAnswer(question, value)));
    },
    sendText: () => {
      const value = text.trim();
      if (!value) return;
      setText('');
      run(() => answerTestClient(projectId, userId, lang, textAnswer(value)));
    },
    reset: () => run(() => resetTestClient(projectId, userId, lang)),
  };
}

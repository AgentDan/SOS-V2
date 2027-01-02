import { useCallback, useEffect, useState } from 'react';
import { createQuestion, deleteQuestion, getDialogue, getNeedKeys, saveQuestion } from '../api/dialogue.api.js';

export function useDialogue(projectId) {
  const [questions, setQuestions] = useState([]);
  const [needKeys, setNeedKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const load = useCallback(async ({ initial = false } = {}) => {
    if (!projectId) return [];
    if (initial) setLoading(true);
    setError('');
    try {
      const [data, keysData] = await Promise.all([
        getDialogue(projectId),
        getNeedKeys(projectId),
      ]);
      const list = data?.questions || [];
      setQuestions(list);
      setNeedKeys(Array.isArray(keysData?.keys) ? keysData.keys : []);
      setSelectedId((current) => {
        if (current && list.some((question) => question.id === current)) return current;
        return null;
      });
      return list;
    } catch (err) {
      if (initial) {
        setQuestions([]);
        setNeedKeys([]);
      }
      setError(err.message || 'Could not load dialogue');
      return [];
    } finally {
      if (initial) setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load({ initial: true });
  }, [load]);

  return {
    questions,
    needKeys,
    loading,
    error,
    selectedId,
    setSelectedId,
    reload: () => load({ initial: true }),
    create: async (body) => {
      const data = await createQuestion(projectId, body);
      await load();
      setSelectedId(data.question.id);
      return data.question;
    },
    save: async (questionId, body) => {
      const data = await saveQuestion(projectId, questionId, body);
      await load();
      return data.question;
    },
    remove: async (questionId) => {
      await deleteQuestion(projectId, questionId);
      const list = await load();
      setSelectedId((current) => {
        if (current && current !== questionId && list.some((question) => question.id === current)) {
          return current;
        }
        return list[0]?.id || null;
      });
    },
  };
}

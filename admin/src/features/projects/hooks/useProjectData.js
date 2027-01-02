import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDialogue, getNeedKeys } from '../api/dialogue.api.js';
import { getEnvironment } from '../api/environment.api.js';
import { getHubUserDialog, listHubUsers } from '../api/hub.api.js';
import { getJournalSummary } from '../api/journal.api.js';
import { listModels } from '../api/models.api.js';
import { listProducts } from '../api/products.api.js';
import { listTypes } from '../api/types.api.js';
import {
  countForSection,
  DATA_SECTIONS,
  filterDataRecords,
  recordsForSection,
} from '../model/projectData.js';

const COUNT_LOADERS = {
  types: (projectId) => listTypes(projectId),
  products: (projectId) => listProducts(projectId),
  models: (projectId) => listModels(projectId),
  questions: async (projectId) => {
    const [payload, keysData] = await Promise.all([
      getDialogue(projectId),
      getNeedKeys(projectId),
    ]);
    return { ...payload, needKeys: Array.isArray(keysData?.keys) ? keysData.keys : [] };
  },
  environment: (projectId) => getEnvironment(projectId),
  clients: () => listHubUsers(),
  conversations: (projectId) => getJournalSummary(projectId),
};

function emptySectionState() {
  return { loading: false, error: '', payload: null, loaded: false };
}

function emptyCounts() {
  return Object.fromEntries(DATA_SECTIONS.map((section) => [section.id, null]));
}

function emptyErrors() {
  return Object.fromEntries(DATA_SECTIONS.map((section) => [section.id, '']));
}

export function useProjectData(projectId) {
  const [sectionId, setSectionId] = useState('types');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [clientId, setClientId] = useState('');
  const [counts, setCounts] = useState(emptyCounts);
  const [countErrors, setCountErrors] = useState(emptyErrors);
  const [sections, setSections] = useState(() => (
    Object.fromEntries(DATA_SECTIONS.map((section) => [section.id, emptySectionState()]))
  ));
  const [lookups, setLookups] = useState({ types: [], products: [], models: [], questions: [], needKeys: [] });
  const requestRef = useRef(0);
  const sectionsRef = useRef(sections);
  const clientIdRef = useRef(clientId);
  sectionsRef.current = sections;
  clientIdRef.current = clientId;

  const patchSection = useCallback((id, patch) => {
    setSections((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  }, []);

  const applyLookups = useCallback((id, payload) => {
    if (id === 'types') setLookups((current) => ({ ...current, types: payload?.types || [] }));
    if (id === 'products') setLookups((current) => ({ ...current, products: payload?.products || [] }));
    if (id === 'models') setLookups((current) => ({ ...current, models: payload?.models || [] }));
    if (id === 'questions') {
      setLookups((current) => ({
        ...current,
        questions: payload?.questions || [],
        needKeys: payload?.needKeys || [],
      }));
    }
  }, []);

  const loadCount = useCallback(async (id, token) => {
    const loader = COUNT_LOADERS[id];
    if (!loader || !projectId) return;
    try {
      const payload = await loader(projectId);
      if (token !== requestRef.current) return;
      applyLookups(id, payload);
      const nextCount = countForSection(id, payload, { projectId, clientId: clientIdRef.current });
      setCounts((current) => ({ ...current, [id]: nextCount }));
      setCountErrors((current) => ({ ...current, [id]: '' }));
      setSections((current) => {
        if (current[id]?.loaded && current[id]?.payload && id !== 'answers') {
          return current;
        }
        return {
          ...current,
          [id]: { loading: false, error: '', payload, loaded: true },
        };
      });
    } catch (err) {
      if (token !== requestRef.current) return;
      setCounts((current) => ({ ...current, [id]: null }));
      setCountErrors((current) => ({ ...current, [id]: err.message || 'Could not load this section' }));
    }
  }, [applyLookups, projectId]);

  const loadCounts = useCallback(async () => {
    if (!projectId) return;
    const token = requestRef.current;
    await Promise.all(Object.keys(COUNT_LOADERS).map((id) => loadCount(id, token)));
  }, [loadCount, projectId]);

  const loadAnswers = useCallback(async (userId, token) => {
    if (!userId) {
      patchSection('answers', { loading: false, error: '', payload: null, loaded: true });
      setCounts((current) => ({ ...current, answers: null }));
      return;
    }
    patchSection('answers', { loading: true, error: '' });
    try {
      const payload = await getHubUserDialog(userId);
      if (token !== requestRef.current) return;
      patchSection('answers', { loading: false, error: '', payload, loaded: true });
      setCounts((current) => ({
        ...current,
        answers: countForSection('answers', payload, { projectId, clientId: userId }),
      }));
      setCountErrors((current) => ({ ...current, answers: '' }));
    } catch (err) {
      if (token !== requestRef.current) return;
      patchSection('answers', {
        loading: false,
        error: err.message || 'Could not load the client answers',
        payload: null,
        loaded: true,
      });
      setCounts((current) => ({ ...current, answers: null }));
      setCountErrors((current) => ({
        ...current,
        answers: err.message || 'Could not load the client answers',
      }));
    }
  }, [patchSection, projectId]);

  const loadSection = useCallback(async (id, { force = false } = {}) => {
    if (!projectId) return;
    const token = requestRef.current;
    if (id === 'turns') {
      patchSection('turns', { loading: false, error: '', payload: null, loaded: true });
      return;
    }
    if (id === 'answers') {
      await loadAnswers(clientIdRef.current, token);
      return;
    }
    const current = sectionsRef.current[id];
    if (!force && current?.loaded && current.payload) return;
    const loader = COUNT_LOADERS[id];
    if (!loader) return;
    patchSection(id, { loading: true, error: '' });
    try {
      const payload = await loader(projectId);
      if (token !== requestRef.current) return;
      applyLookups(id, payload);
      patchSection(id, { loading: false, error: '', payload, loaded: true });
      setCounts((currentCounts) => ({
        ...currentCounts,
        [id]: countForSection(id, payload, { projectId, clientId: clientIdRef.current }),
      }));
      setCountErrors((currentErrors) => ({ ...currentErrors, [id]: '' }));
    } catch (err) {
      if (token !== requestRef.current) return;
      patchSection(id, {
        loading: false,
        error: err.message || 'Could not load this section',
        payload: null,
        loaded: true,
      });
    }
  }, [applyLookups, loadAnswers, patchSection, projectId]);

  const reset = useCallback(() => {
    requestRef.current += 1;
    setSectionId('types');
    setQuery('');
    setSelectedId('');
    setClientId('');
    setCounts(emptyCounts());
    setCountErrors(emptyErrors());
    setLookups({ types: [], products: [], models: [], questions: [], needKeys: [] });
    setSections(Object.fromEntries(DATA_SECTIONS.map((section) => [section.id, emptySectionState()])));
  }, []);

  useEffect(() => {
    reset();
    if (!projectId) return undefined;
    const token = requestRef.current;
    loadCounts();
    return () => {
      if (requestRef.current === token) requestRef.current += 1;
    };
  }, [loadCounts, projectId, reset]);

  useEffect(() => {
    loadSection(sectionId);
  }, [loadSection, sectionId]);

  useEffect(() => {
    if (sectionId !== 'answers') return;
    loadAnswers(clientId, requestRef.current);
  }, [clientId, loadAnswers, sectionId]);

  const section = sections[sectionId] || emptySectionState();
  const records = useMemo(
    () => recordsForSection(sectionId, section.payload, { projectId, clientId }),
    [clientId, projectId, section.payload, sectionId],
  );
  const visible = useMemo(
    () => filterDataRecords(records, query, sectionId),
    [query, records, sectionId],
  );

  useEffect(() => {
    if (!visible.length) {
      setSelectedId('');
      return;
    }
    if (!visible.some((item) => item.id === selectedId)) {
      setSelectedId(visible[0].id);
    }
  }, [selectedId, visible]);

  const selected = visible.find((item) => item.id === selectedId) || null;

  const selectSection = useCallback((id) => {
    setSectionId(id);
    setQuery('');
    setSelectedId('');
  }, []);

  const selectRecord = useCallback((id) => {
    setSelectedId(id);
    if (sectionId === 'clients') setClientId(id);
  }, [sectionId]);

  const refresh = useCallback(async () => {
    requestRef.current += 1;
    const token = requestRef.current;
    setSections(Object.fromEntries(DATA_SECTIONS.map((item) => [item.id, emptySectionState()])));
    await Promise.all(Object.keys(COUNT_LOADERS).map((id) => loadCount(id, token)));
    if (sectionId === 'answers') await loadAnswers(clientIdRef.current, token);
    else if (sectionId === 'turns') patchSection('turns', { loading: false, error: '', payload: null, loaded: true });
  }, [loadAnswers, loadCount, patchSection, sectionId]);

  return {
    sectionId,
    query,
    selectedId,
    clientId,
    counts,
    countErrors,
    lookups,
    records,
    visible,
    selected,
    loading: section.loading,
    error: section.error || countErrors[sectionId] || '',
    selectSection,
    selectRecord,
    setQuery,
    refresh,
  };
}

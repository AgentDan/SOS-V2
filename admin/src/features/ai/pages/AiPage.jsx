import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { ConnectionCard } from '../components/ConnectionCard.jsx';
import { useAi } from '../hooks/useAi.js';
import { modelNameError } from '../model/ai.js';

export function AiPage() {
  const aiApi = useAi();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [keyConfigured, setKeyConfigured] = useState(false);
  const [model, setModel] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [modelError, setModelError] = useState('');
  const [enabledError, setEnabledError] = useState('');
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);

  function apply(ai) {
    setKeyConfigured(ai?.keyConfigured === true);
    setModel(typeof ai?.model === 'string' ? ai.model : '');
    setEnabled(ai?.enabled === true);
  }

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await aiApi.load();
      apply(data?.ai);
    } catch (err) {
      setError(err.message || 'Could not load AI settings');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveModel() {
    const localError = modelNameError(model);
    if (localError) {
      setModelError(localError);
      return;
    }
    setSaving(true);
    setModelError('');
    try {
      const data = await aiApi.save({ model });
      apply(data?.ai);
    } catch (err) {
      setModelError(err.message || 'Could not save the model');
    } finally {
      setSaving(false);
    }
  }

  async function toggleEnabled(next) {
    setEnabledError('');
    try {
      const data = await aiApi.save({ enabled: next });
      apply(data?.ai);
    } catch (err) {
      setEnabledError(err.message || 'Could not update AI');
    }
  }

  async function checkConnection() {
    setChecking(true);
    setCheckResult(null);
    try {
      const data = await aiApi.check();
      setCheckResult(data);
    } catch (err) {
      setCheckResult({ ok: false, ms: 0, message: err.message || 'Could not check the connection' });
    } finally {
      setChecking(false);
    }
  }

  if (loading) {
    return (
      <p className="text-ui text-muted" role="status">
        Loading…
      </p>
    );
  }

  if (error) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p className="m-0">{error}</p>
        <Button kind="secondary" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <ConnectionCard
      keyConfigured={keyConfigured}
      model={model}
      modelError={modelError}
      enabled={enabled}
      enabledError={enabledError}
      saving={saving}
      checking={checking}
      checkResult={checkResult}
      onModel={(value) => {
        setModel(value);
        setModelError('');
      }}
      onSave={saveModel}
      onToggle={toggleEnabled}
      onCheck={checkConnection}
    />
  );
}

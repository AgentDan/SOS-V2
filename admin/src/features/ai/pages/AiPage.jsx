import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { FrameBand } from '../../../shared/ui/FrameBand.jsx';
import { FrameBody } from '../../../shared/ui/FrameBody.jsx';
import { Sheet } from '../../../shared/ui/Sheet.jsx';
import { ConnectionCard } from '../components/ConnectionCard.jsx';
import { ThresholdsCard } from '../components/ThresholdsCard.jsx';
import { TryCard } from '../components/TryCard.jsx';
import { useAi } from '../hooks/useAi.js';
import { modelNameError, optionLines, optionsError, phraseError, thresholdFieldErrors } from '../model/ai.js';

const emptyThresholdErrors = { highConfidence: '', mediumConfidence: '', waitSeconds: '' };

export function AiPage() {
  const aiApi = useAi();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [keyConfigured, setKeyConfigured] = useState(false);
  const [model, setModel] = useState('');
  const [savedModel, setSavedModel] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [high, setHigh] = useState('0.8');
  const [medium, setMedium] = useState('0.5');
  const [wait, setWait] = useState('5');
  const [appliedHigh, setAppliedHigh] = useState(0.8);
  const [appliedMedium, setAppliedMedium] = useState(0.5);
  const [modelError, setModelError] = useState('');
  const [enabledError, setEnabledError] = useState('');
  const [thresholdErrors, setThresholdErrors] = useState(emptyThresholdErrors);
  const [saving, setSaving] = useState(false);
  const [savingThresholds, setSavingThresholds] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);
  const [phrase, setPhrase] = useState('');
  const [options, setOptions] = useState('');
  const [phraseFieldError, setPhraseFieldError] = useState('');
  const [optionsFieldError, setOptionsFieldError] = useState('');
  const [trying, setTrying] = useState(false);
  const [tryResult, setTryResult] = useState(null);

  function apply(ai) {
    const nextModel = typeof ai?.model === 'string' ? ai.model : '';
    setKeyConfigured(ai?.keyConfigured === true);
    setModel(nextModel);
    setSavedModel(nextModel);
    setEnabled(ai?.enabled === true);
    setHigh(String(ai?.highConfidence ?? 0.8));
    setMedium(String(ai?.mediumConfidence ?? 0.5));
    setWait(String(ai?.waitSeconds ?? 5));
    setAppliedHigh(typeof ai?.highConfidence === 'number' ? ai.highConfidence : 0.8);
    setAppliedMedium(typeof ai?.mediumConfidence === 'number' ? ai.mediumConfidence : 0.5);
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

  async function saveThresholds() {
    const local = thresholdFieldErrors({ highConfidence: high, mediumConfidence: medium, waitSeconds: wait });
    if (Object.keys(local).length) {
      setThresholdErrors({ ...emptyThresholdErrors, ...local });
      return;
    }
    setSavingThresholds(true);
    setThresholdErrors(emptyThresholdErrors);
    try {
      const data = await aiApi.save({
        highConfidence: Number(high),
        mediumConfidence: Number(medium),
        waitSeconds: Number(wait),
      });
      apply(data?.ai);
    } catch (err) {
      const field = err.data?.field;
      if (field) setThresholdErrors({ ...emptyThresholdErrors, [field]: err.message });
      else setThresholdErrors({ ...emptyThresholdErrors, highConfidence: err.message || 'Could not save thresholds' });
    } finally {
      setSavingThresholds(false);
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

  async function tryPhrase() {
    const nextPhraseError = phraseError(phrase);
    const nextOptionsError = optionsError(options);
    setPhraseFieldError(nextPhraseError);
    setOptionsFieldError(nextOptionsError);
    if (nextPhraseError || nextOptionsError) return;
    setTrying(true);
    setTryResult(null);
    try {
      const data = await aiApi.tryPhrase({ phrase: phrase.trim(), options: optionLines(options) });
      setTryResult(data);
    } catch (err) {
      const field = err.data?.field;
      if (field === 'phrase') setPhraseFieldError(err.message);
      else if (field === 'options') setOptionsFieldError(err.message);
      else setTryResult({ ok: false, message: err.message || 'Could not try the phrase' });
    } finally {
      setTrying(false);
    }
  }

  return (
    <div>
      <FrameBand>
        <div className="min-w-0">
          <p className="m-0 text-cap font-semibold tracking-[0.08em] text-rail-muted uppercase">AI</p>
          {loading ? null : (
            <>
              <p className="m-0 font-display text-xl font-semibold text-white">{model ? model : 'No model yet'}</p>
              <p className="m-0 mt-0.5 text-cap text-rail-muted">
                {enabled ? 'Enabled' : 'Disabled'}
                {keyConfigured ? '' : ' · Key not set'}
              </p>
            </>
          )}
        </div>
      </FrameBand>
      <FrameBody>
        <Sheet>
          {loading ? (
            <p className="text-ui text-muted" role="status">
              Loading…
            </p>
          ) : error ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
              <p className="m-0">{error}</p>
              <Button kind="secondary" onClick={load}>
                Try again
              </Button>
            </div>
          ) : (
            <div className="grid max-w-3xl gap-4">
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
              <ThresholdsCard
                high={high}
                medium={medium}
                wait={wait}
                errors={thresholdErrors}
                saving={savingThresholds}
                onHigh={(value) => {
                  setHigh(value);
                  setThresholdErrors(emptyThresholdErrors);
                }}
                onMedium={(value) => {
                  setMedium(value);
                  setThresholdErrors(emptyThresholdErrors);
                }}
                onWait={(value) => {
                  setWait(value);
                  setThresholdErrors(emptyThresholdErrors);
                }}
                onSave={saveThresholds}
              />
              <TryCard
                phrase={phrase}
                options={options}
                phraseError={phraseFieldError}
                optionsError={optionsFieldError}
                canTry={keyConfigured && Boolean(savedModel)}
                trying={trying}
                result={tryResult}
                high={appliedHigh}
                medium={appliedMedium}
                onPhrase={(value) => {
                  setPhrase(value);
                  setPhraseFieldError('');
                }}
                onOptions={(value) => {
                  setOptions(value);
                  setOptionsFieldError('');
                }}
                onTry={tryPhrase}
              />
            </div>
          )}
        </Sheet>
      </FrameBody>
    </div>
  );
}

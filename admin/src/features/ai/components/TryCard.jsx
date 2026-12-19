import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { confidenceLabel, outcomeLabel, tryDetail } from '../model/ai.js';

function areaClass(invalid) {
  return `min-h-24 w-full rounded-ctl bg-white px-3 py-2 font-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${invalid ? 'border-2 border-danger' : 'border border-line-strong'}`;
}

function ConfidenceBar({ confidence, high, medium }) {
  const width = Math.max(0, Math.min(100, confidence * 100));
  const highAt = Math.max(0, Math.min(100, high * 100));
  const mediumAt = Math.max(0, Math.min(100, medium * 100));
  return (
    <div className="relative mt-2 h-2 rounded-full bg-sand" aria-hidden="true">
      <div className="h-2 rounded-full bg-ok" style={{ width: `${width}%` }} />
      <span className="absolute top-0 h-2 w-0.5 bg-orange" style={{ left: `${mediumAt}%` }} />
      <span className="absolute top-0 h-2 w-0.5 bg-ink" style={{ left: `${highAt}%` }} />
    </div>
  );
}

function TryResult({ result, high, medium }) {
  if (!result) return null;
  if (result.ok !== true) {
    return (
      <div role="status">
        <p className="m-0 text-ui text-danger">{result.message}</p>
        {result.decisionText ? (
          <div className="mt-3">
            <h3 className="m-0 font-display text-base font-semibold">What the system would do</h3>
            <p className="m-0 mt-1 text-ui">{result.decisionText}</p>
          </div>
        ) : null}
      </div>
    );
  }
  const detail = tryDetail(result);
  return (
    <div role="status" className="grid gap-3">
      <div>
        <p className="m-0 text-ui font-medium text-muted">Outcome</p>
        <p className="m-0 mt-1">{outcomeLabel(result.outcome)}</p>
        {detail ? <p className="m-0 mt-1">{detail}</p> : null}
      </div>
      <div>
        <p className="m-0 text-ui font-medium text-muted">Confidence</p>
        <p className="m-0 mt-1">{confidenceLabel(result.confidence)}</p>
        <ConfidenceBar confidence={result.confidence} high={high} medium={medium} />
      </div>
      <div>
        <h3 className="m-0 font-display text-base font-semibold">What the system would do</h3>
        <p className="m-0 mt-1 text-ui">{result.decisionText}</p>
      </div>
      <p className="m-0 text-ui text-muted">{result.ms} ms</p>
    </div>
  );
}

export function TryCard({
  phrase,
  options,
  phraseError,
  optionsError,
  canTry,
  trying,
  result,
  high,
  medium,
  onPhrase,
  onOptions,
  onTry,
}) {
  return (
    <Card as="section" className="p-4 sm:p-5" aria-labelledby="ai-try-title">
      <h2 id="ai-try-title" className="m-0 font-display text-xl font-semibold">
        Try a phrase
      </h2>
      <form
        className="mt-4 grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onTry();
        }}
      >
        <Field id="ai-phrase" label="Client phrase" error={phraseError}>
          <textarea
            id="ai-phrase"
            className={areaClass(Boolean(phraseError))}
            value={phrase}
            maxLength={300}
            rows={3}
            aria-invalid={phraseError ? 'true' : undefined}
            onChange={(event) => onPhrase(event.target.value)}
          />
        </Field>
        <Field id="ai-options" label="Answer options, one per line" error={optionsError}>
          <textarea
            id="ai-options"
            className={areaClass(Boolean(optionsError))}
            value={options}
            rows={5}
            aria-invalid={optionsError ? 'true' : undefined}
            onChange={(event) => onOptions(event.target.value)}
          />
        </Field>
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <Button type="submit" disabled={!canTry || trying} aria-describedby={canTry ? undefined : 'ai-try-hint'}>
            {trying ? 'Trying…' : 'Try'}
          </Button>
          {!canTry ? (
            <p className="m-0 text-ui text-muted" id="ai-try-hint">
              Set the model and the API key first
            </p>
          ) : null}
        </div>
        <TryResult result={result} high={high} medium={medium} />
      </form>
    </Card>
  );
}

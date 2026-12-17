import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';
import { Switch } from '../../../shared/ui/Switch.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { checkResultText } from '../model/ai.js';

export function ConnectionCard({
  keyConfigured,
  model,
  modelError,
  enabled,
  enabledError,
  saving,
  checking,
  checkResult,
  onModel,
  onSave,
  onToggle,
  onCheck,
}) {
  const checkText = checkResult ? checkResultText(checkResult) : '';

  return (
    <Card as="section" className="max-w-3xl p-4 sm:p-5" aria-labelledby="ai-connection-title">
      <h2 id="ai-connection-title" className="m-0 font-display text-xl font-semibold">
        Connection
      </h2>
      <div className="mt-4 grid gap-4">
        <div>
          <p className="m-0 text-ui font-medium text-muted">Provider</p>
          <p className="m-0 mt-1">OpenAI</p>
        </div>
        <div>
          <p className="m-0 text-ui font-medium text-muted">API key</p>
          <div className="mt-1">
            <Pill tone={keyConfigured ? 'ok' : 'danger'}>{keyConfigured ? 'Set' : 'Not set'}</Pill>
          </div>
          <p className="m-0 mt-1.5 text-ui text-muted">
            The key is set on the server in the OPENAI_API_KEY variable. It is never shown here.
          </p>
        </div>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          <Field
            id="ai-model"
            label="Model"
            error={modelError}
            hint="Enter the model name exactly as OpenAI shows it."
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <TextInput
                id="ai-model"
                className="min-w-0 w-full flex-1"
                value={model}
                invalid={Boolean(modelError)}
                autoComplete="off"
                spellCheck={false}
                maxLength={100}
                onChange={(event) => onModel(event.target.value)}
              />
              <Button type="submit" disabled={saving} className="shrink-0">
                Save
              </Button>
            </div>
          </Field>
        </form>
        <div>
          <div className="flex items-center gap-3">
            <span className="text-ui font-medium">AI enabled</span>
            <Switch id="ai-enabled" label="AI enabled" checked={enabled} onChange={onToggle} />
          </div>
          <p className="m-0 mt-1.5 text-ui text-muted">When off, clients get answer buttons only.</p>
          {enabledError ? (
            <p className="m-0 mt-1.5 text-ui text-danger" role="alert">
              {enabledError}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <Button kind="secondary" disabled={checking} onClick={onCheck}>
            {checking ? 'Checking…' : 'Check connection'}
          </Button>
          {checkText ? (
            <p className={`m-0 text-ui break-words ${checkResult.ok ? 'text-ok' : 'text-danger'}`} role="status">
              {checkText}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

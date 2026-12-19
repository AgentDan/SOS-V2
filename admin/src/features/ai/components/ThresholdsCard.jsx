import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';

export function ThresholdsCard({
  high,
  medium,
  wait,
  errors,
  saving,
  onHigh,
  onMedium,
  onWait,
  onSave,
}) {
  return (
    <Card as="section" className="p-4 sm:p-5" aria-labelledby="ai-thresholds-title">
      <h2 id="ai-thresholds-title" className="m-0 font-display text-xl font-semibold">
        Thresholds
      </h2>
      <form
        className="mt-4 grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="ai-high" label="High confidence from" error={errors.highConfidence}>
            <TextInput
              id="ai-high"
              className="w-full"
              value={high}
              inputMode="decimal"
              invalid={Boolean(errors.highConfidence)}
              autoComplete="off"
              onChange={(event) => onHigh(event.target.value)}
            />
          </Field>
          <Field id="ai-medium" label="Medium confidence from" error={errors.mediumConfidence}>
            <TextInput
              id="ai-medium"
              className="w-full"
              value={medium}
              inputMode="decimal"
              invalid={Boolean(errors.mediumConfidence)}
              autoComplete="off"
              onChange={(event) => onMedium(event.target.value)}
            />
          </Field>
          <Field id="ai-wait" label="AI wait, seconds" error={errors.waitSeconds}>
            <TextInput
              id="ai-wait"
              className="w-full"
              value={wait}
              inputMode="numeric"
              invalid={Boolean(errors.waitSeconds)}
              autoComplete="off"
              onChange={(event) => onWait(event.target.value)}
            />
          </Field>
        </div>
        <p className="m-0 text-ui text-muted">
          High: accept the answer. Medium: ask the client to confirm. Low: show the answer buttons. AI only suggests, the code decides.
        </p>
        <div>
          <Button type="submit" disabled={saving}>
            Save
          </Button>
        </div>
      </form>
    </Card>
  );
}

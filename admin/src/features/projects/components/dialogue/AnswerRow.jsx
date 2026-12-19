import { Button } from '../../../../shared/ui/Button.jsx';
import { Field } from '../../../../shared/ui/Field.jsx';
import { Select } from '../../../../shared/ui/Select.jsx';
import { TextInput } from '../../../../shared/ui/TextInput.jsx';

export function AnswerRow({
  index,
  answer,
  doesOptions,
  nextOptions,
  errors = {},
  onChange,
  onDelete,
}) {
  const n = index + 1;
  const prefix = `dialogue-answer-${answer.id}`;
  const fieldPrefix = `answers.${index}`;

  function set(field, value) {
    onChange({ ...answer, [field]: value });
  }

  return (
    <div className="rounded-card border border-line bg-cream p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-ui font-semibold">Answer {n}</p>
        <Button kind="danger" aria-label={`Delete answer ${n}`} onClick={onDelete}>
          Delete
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={`${prefix}-label`} label="Label" error={errors[`${fieldPrefix}.label`]}>
          <TextInput
            id={`${prefix}-label`}
            className="w-full"
            value={answer.label}
            onChange={(event) => set('label', event.target.value)}
          />
        </Field>
        <Field id={`${prefix}-synonyms`} label="Synonyms" error={errors[`${fieldPrefix}.synonyms`]}>
          <TextInput
            id={`${prefix}-synonyms`}
            className="w-full"
            value={answer.synonyms}
            onChange={(event) => set('synonyms', event.target.value)}
          />
        </Field>
        <Field id={`${prefix}-does`} label="What the answer does" error={errors[`${fieldPrefix}.does`]}>
          <Select
            id={`${prefix}-does`}
            className="w-full"
            value={answer.does}
            onChange={(event) => set('does', event.target.value)}
          >
            {doesOptions.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </Select>
        </Field>
        <Field id={`${prefix}-next`} label="Next step" error={errors[`${fieldPrefix}.next`]}>
          <Select
            id={`${prefix}-next`}
            className="w-full"
            value={answer.next}
            onChange={(event) => set('next', event.target.value)}
          >
            {nextOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </Select>
        </Field>
      </div>
    </div>
  );
}

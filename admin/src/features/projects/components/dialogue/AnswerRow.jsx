import { Button } from '../../../../shared/ui/Button.jsx';
import { Field } from '../../../../shared/ui/Field.jsx';
import { Select } from '../../../../shared/ui/Select.jsx';
import { TextInput } from '../../../../shared/ui/TextInput.jsx';

export function AnswerRow({ index, answer, doesOptions, nextOptions }) {
  const n = index + 1;
  const prefix = `dialogue-answer-${answer.id}`;

  return (
    <div className="rounded-card border border-line bg-cream p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-ui font-semibold">Answer {n}</p>
        <Button kind="danger" aria-label={`Delete answer ${n}`}>
          Delete
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={`${prefix}-label`} label="Label">
          <TextInput id={`${prefix}-label`} className="w-full" defaultValue={answer.label} readOnly />
        </Field>
        <Field id={`${prefix}-synonyms`} label="Synonyms">
          <TextInput id={`${prefix}-synonyms`} className="w-full" defaultValue={answer.synonyms} readOnly />
        </Field>
        <Field id={`${prefix}-does`} label="What the answer does">
          <Select id={`${prefix}-does`} className="w-full" defaultValue={answer.does}>
            {doesOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </Select>
        </Field>
        <Field id={`${prefix}-next`} label="Next step">
          <Select id={`${prefix}-next`} className="w-full" defaultValue={answer.next}>
            {nextOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </Select>
        </Field>
      </div>
    </div>
  );
}

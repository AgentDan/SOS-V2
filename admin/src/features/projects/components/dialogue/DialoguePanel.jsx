import { Button } from '../../../../shared/ui/Button.jsx';
import { Field } from '../../../../shared/ui/Field.jsx';
import { TextInput } from '../../../../shared/ui/TextInput.jsx';
import { dialogueSample } from '../../model/dialogueSample.js';
import { QuestionCard } from './QuestionCard.jsx';
import { QuestionList } from './QuestionList.jsx';

const PHASE_CHIPS = [
  { id: 'all', label: 'All', count: dialogueSample.questionCount },
  ...dialogueSample.phases,
];

export function DialoguePanel() {
  return (
    <div className="min-w-0">
      <p className="mt-0 mb-3 text-ui text-muted">Preview with sample data. Nothing is saved.</p>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-2">
          <h2 className="m-0 font-display text-xl font-semibold">Questionnaire</h2>
          <p className="m-0 text-ui text-muted">
            {dialogueSample.questionCount} questions · {dialogueSample.phaseCount} phases
          </p>
        </div>
        <Button>+ Add question</Button>
      </div>
      <div className="mb-3.5">
        <Field id="dialogue-search" label="Search questions" labelHidden className="max-w-sm">
          <TextInput
            id="dialogue-search"
            type="search"
            className="w-full"
            placeholder="Search questions"
            defaultValue=""
            readOnly
          />
        </Field>
      </div>
      <div className="mb-3.5 flex flex-wrap gap-2" role="group" aria-label="Filter by phase">
        {PHASE_CHIPS.map((chip) => {
          const active = chip.id === 'all';
          return (
            <button
              key={chip.id}
              type="button"
              className={`min-h-9 cursor-pointer rounded-full px-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${active ? 'border border-charcoal bg-charcoal text-white' : 'border border-line-strong bg-white'}`}
              aria-pressed={active}
            >
              {chip.label} {chip.count}
            </button>
          );
        })}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <QuestionList
          phases={dialogueSample.phases}
          questions={dialogueSample.questions}
          selectedId={dialogueSample.selectedId}
        />
        <QuestionCard sample={dialogueSample} />
      </div>
    </div>
  );
}

import { Button } from '../../../../shared/ui/Button.jsx';
import { Card } from '../../../../shared/ui/Card.jsx';
import { Field } from '../../../../shared/ui/Field.jsx';
import { Select } from '../../../../shared/ui/Select.jsx';
import { Switch } from '../../../../shared/ui/Switch.jsx';
import { TextInput } from '../../../../shared/ui/TextInput.jsx';
import { AnswerRow } from './AnswerRow.jsx';
import { ChecksCard } from './ChecksCard.jsx';
import { ClientPreview } from './ClientPreview.jsx';

function SectionCard({ number, title, children }) {
  return (
    <Card as="section" className="p-4">
      <h3 className="mt-0 mb-3 font-display text-xl font-semibold">
        <span className="text-muted">{number} </span>
        {title}
      </h3>
      {children}
    </Card>
  );
}

function RelationChip({ id, current = false }) {
  return (
    <span
      className={`inline-flex min-h-9 items-center rounded-full px-3 font-semibold ${current ? 'border border-charcoal bg-charcoal text-white' : 'border border-line-strong bg-white'}`}
    >
      {id}
    </span>
  );
}

export function QuestionCard({ sample }) {
  const { card, questions, phaseOptions, importanceOptions, answerFormOptions, answerDoesOptions } = sample;
  const nextOptions = [...questions.map((question) => question.id), 'END'];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card className="flex flex-wrap items-center gap-2 p-3">
        <span className="text-ui text-muted">Comes from</span>
        {card.comesFrom.map((id) => (
          <RelationChip key={id} id={id} />
        ))}
        <RelationChip id={card.id} current />
        <span className="text-ui text-muted">Goes to</span>
        {card.goesTo.map((id) => (
          <RelationChip key={id} id={id} />
        ))}
      </Card>

      <SectionCard number="1" title="Question">
        <div className="grid gap-3">
          <Field id="dialogue-question-text" label="Question text (the client sees it)">
            <TextInput id="dialogue-question-text" className="w-full" defaultValue={card.text} readOnly />
          </Field>
          <Field id="dialogue-question-hint" label="Hint under the question">
            <TextInput id="dialogue-question-hint" className="w-full" defaultValue={card.hint} readOnly />
          </Field>
          <Field id="dialogue-question-why" label="Why we ask">
            <TextInput id="dialogue-question-why" className="w-full" defaultValue={card.why} readOnly />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="dialogue-question-phase" label="Phase">
              <Select id="dialogue-question-phase" className="w-full" defaultValue={card.phase}>
                {phaseOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </Select>
            </Field>
            <Field id="dialogue-question-importance" label="Importance">
              <Select id="dialogue-question-importance" className="w-full" defaultValue={card.importance}>
                {importanceOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      </SectionCard>

      <SectionCard number="2" title="How the client answers">
        <div className="grid gap-3">
          <Field id="dialogue-answer-form" label="Answer form">
            <Select id="dialogue-answer-form" className="w-full" defaultValue={card.answerForm}>
              {answerFormOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </Select>
          </Field>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ui font-medium">Free text</span>
            <Switch id="dialogue-free-text" label="Free text" checked={card.freeText} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ui font-medium">Button &quot;I don&apos;t know, help me&quot;</span>
            <Switch id="dialogue-help-button" label={'Button "I don\'t know, help me"'} checked={card.helpButton} />
          </div>
          <div className="grid gap-3">
            {card.answers.map((answer, index) => (
              <AnswerRow
                key={answer.id}
                index={index}
                answer={answer}
                doesOptions={answerDoesOptions}
                nextOptions={nextOptions}
              />
            ))}
          </div>
          <div>
            <Button kind="secondary">+ Add answer</Button>
          </div>
        </div>
      </SectionCard>

      <SectionCard number="3" title="What the client will see">
        <ClientPreview text={card.text} answers={card.answers} freeText={card.freeText} />
      </SectionCard>

      <SectionCard number="4" title="If rejected">
        <Field id="dialogue-reject-next" label="Next step after a rejection" hint="Used when the scene check says no.">
          <Select id="dialogue-reject-next" className="w-full" defaultValue={card.rejectNext}>
            {nextOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </Select>
        </Field>
      </SectionCard>

      <SectionCard number="5" title="Checks">
        <ChecksCard checks={card.checks} />
      </SectionCard>

      <div className="flex flex-wrap justify-end gap-2">
        <Button kind="secondary">Discard changes</Button>
        <Button>Save</Button>
      </div>
    </div>
  );
}

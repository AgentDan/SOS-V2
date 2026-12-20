import { Button } from '../../../../shared/ui/Button.jsx';
import { Card } from '../../../../shared/ui/Card.jsx';
import { Field } from '../../../../shared/ui/Field.jsx';
import { LangField } from '../../../../shared/ui/LangField.jsx';
import { Select } from '../../../../shared/ui/Select.jsx';
import { Switch } from '../../../../shared/ui/Switch.jsx';
import { useTranslate } from '../../hooks/useTranslate.js';
import {
  ANSWER_DOES,
  ANSWER_FORMS,
  IMPORTANCE,
  langErrorMap,
  PHASES,
} from '../../model/dialogue.js';
import { applyQuestionTranslations, questionTranslateItems } from '../../model/translate.js';
import { AnswerRow } from './AnswerRow.jsx';
import { ChecksCard } from './ChecksCard.jsx';
import { ClientPreview } from './ClientPreview.jsx';
import { TranslateButton } from '../TranslateButton.jsx';

function SectionCard({ number, title, action, children }) {
  return (
    <Card as="section" className="p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <h3 className="mt-0 mb-0 font-display text-xl font-semibold">
          <span className="text-muted">{number} </span>
          {title}
        </h3>
        {action}
      </div>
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

export function QuestionCard({
  card,
  questions,
  comesFrom,
  goesTo,
  checks,
  products = [],
  errors = {},
  dirty,
  saving,
  saved,
  onChange,
  onAddAnswer,
  onDeleteAnswer,
  onSave,
  onDiscard,
  onDelete,
}) {
  const nextOptions = [...questions.map((question) => question.id), 'END'];
  const translate = useTranslate();

  function set(field, value) {
    onChange({ ...card, [field]: value });
  }

  async function translateQuestion() {
    const result = await translate.run(questionTranslateItems(card), (items) => (
      applyQuestionTranslations(card, items)
    ));
    if (result) onChange(result.card);
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card className="flex flex-wrap items-center gap-2 p-3">
        <span className="text-ui text-muted">Comes from</span>
        {comesFrom.map((id) => (
          <RelationChip key={id} id={id} />
        ))}
        <RelationChip id={card.id} current />
        <span className="text-ui text-muted">Goes to</span>
        {goesTo.map((id) => (
          <RelationChip key={id} id={id} />
        ))}
      </Card>

      <SectionCard
        number="1"
        title="Question"
        action={(
          <TranslateButton
            compact
            busy={translate.busy}
            status={translate.status}
            error={translate.error}
            onClick={translateQuestion}
          />
        )}
      >
        <div className="grid gap-3">
          <LangField
            id="dialogue-question-text"
            label="Question text (the client sees it)"
            required
            multiline
            maxLength={300}
            value={card.text}
            errors={langErrorMap(errors, 'text')}
            onChange={(value) => set('text', value)}
          />
          <LangField
            id="dialogue-question-hint"
            label="Hint under the question"
            multiline
            maxLength={300}
            value={card.hint}
            errors={langErrorMap(errors, 'hint')}
            onChange={(value) => set('hint', value)}
          />
          <LangField
            id="dialogue-question-why"
            label="Why we ask"
            multiline
            maxLength={300}
            value={card.why}
            errors={langErrorMap(errors, 'why')}
            onChange={(value) => set('why', value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="dialogue-question-phase" label="Phase" error={errors.phase}>
              <Select
                id="dialogue-question-phase"
                className="w-full"
                value={card.phase}
                onChange={(event) => set('phase', event.target.value)}
              >
                {PHASES.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </Select>
            </Field>
            <Field id="dialogue-question-importance" label="Importance" error={errors.importance}>
              <Select
                id="dialogue-question-importance"
                className="w-full"
                value={card.importance}
                onChange={(event) => set('importance', event.target.value)}
              >
                {IMPORTANCE.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      </SectionCard>

      <SectionCard number="2" title="How the client answers">
        <div className="grid gap-3">
          <Field id="dialogue-answer-form" label="Answer form" error={errors.answerForm}>
            <Select
              id="dialogue-answer-form"
              className="w-full"
              value={card.answerForm}
              onChange={(event) => set('answerForm', event.target.value)}
            >
              {ANSWER_FORMS.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </Select>
          </Field>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ui font-medium">Free text</span>
            <Switch
              id="dialogue-free-text"
              label="Free text"
              checked={card.freeText}
              onChange={(value) => set('freeText', value)}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ui font-medium">Button &quot;I don&apos;t know, help me&quot;</span>
            <Switch
              id="dialogue-help-button"
              label={'Button "I don\'t know, help me"'}
              checked={card.helpButton}
              onChange={(value) => set('helpButton', value)}
            />
          </div>
          {errors.answers ? <p className="m-0 text-ui text-danger" role="alert">{errors.answers}</p> : null}
          <div className="grid gap-3">
            {card.answers.map((answer, index) => (
              <AnswerRow
                key={answer.id}
                index={index}
                answer={answer}
                doesOptions={ANSWER_DOES}
                nextOptions={nextOptions}
                products={products}
                errors={errors}
                onChange={(nextAnswer) => {
                  const answers = card.answers.map((item, itemIndex) => (
                    itemIndex === index ? nextAnswer : item
                  ));
                  set('answers', answers);
                }}
                onDelete={() => onDeleteAnswer(index)}
              />
            ))}
          </div>
          <div>
            <Button kind="secondary" onClick={onAddAnswer} disabled={card.answers.length >= 10}>
              + Add answer
            </Button>
          </div>
        </div>
      </SectionCard>

      <SectionCard number="3" title="What the client will see">
        <ClientPreview text={card.text} answers={card.answers} freeText={card.freeText} />
      </SectionCard>

      <SectionCard number="4" title="If rejected">
        <Field id="dialogue-reject-next" label="Next step after a rejection" hint="Used when the scene check says no." error={errors.rejectNext}>
          <Select
            id="dialogue-reject-next"
            className="w-full"
            value={card.rejectNext}
            onChange={(event) => set('rejectNext', event.target.value)}
          >
            {nextOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </Select>
        </Field>
      </SectionCard>

      <SectionCard number="5" title="Checks">
        <ChecksCard checks={checks} />
      </SectionCard>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {saved ? <p className="m-0 mr-auto text-ui text-muted" role="status">Saved</p> : null}
        <Button kind="danger" onClick={onDelete}>Delete question</Button>
        <Button kind="secondary" disabled={!dirty || saving} onClick={onDiscard}>Discard changes</Button>
        <Button disabled={!dirty || saving} onClick={onSave}>{saving ? 'Saving…' : 'Save'}</Button>
      </div>
    </div>
  );
}

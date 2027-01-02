import { useState } from 'react';
import { pick } from '../../../../shared/lang.js';
import { Button } from '../../../../shared/ui/Button.jsx';
import { ConfirmDeleteDialog } from '../../../../shared/ui/ConfirmDeleteDialog.jsx';
import { Field } from '../../../../shared/ui/Field.jsx';
import { LangField } from '../../../../shared/ui/LangField.jsx';
import { Select } from '../../../../shared/ui/Select.jsx';
import { useTranslate } from '../../hooks/useTranslate.js';
import { NeedRows } from '../../blocks/index.js';
import { langErrorMap } from '../../model/dialogue.js';
import { productHasModel } from '../../model/products.js';
import { applyAnswerTranslations, answerTranslateItems } from '../../model/translate.js';
import { TranslateButton } from '../TranslateButton.jsx';

function productLabel(product) {
  const base = `${product.sku} · ${pick(product.name, 'ru')}`;
  return productHasModel(product) ? base : `${base} · no 3D model`;
}

export function AnswerRow({
  index,
  answer,
  doesOptions,
  nextOptions,
  products = [],
  needKeys = [],
  errors = {},
  onChange,
  onDelete,
}) {
  const n = index + 1;
  const prefix = `dialogue-answer-${answer.id}`;
  const fieldPrefix = `answers.${index}`;
  const translate = useTranslate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const confirmValue = pick(answer.label, 'ru') || `Answer ${n}`;

  function set(field, value) {
    onChange({ ...answer, [field]: value });
  }

  async function translateAnswer() {
    const result = await translate.run(answerTranslateItems(answer), (items) => (
      applyAnswerTranslations(answer, items)
    ));
    if (result) onChange(result.answer);
  }

  function setDoes(value) {
    onChange({
      ...answer,
      does: value,
      productId: value === 'need' ? '' : (answer.productId || ''),
    });
  }

  return (
    <div className="rounded-card border border-line bg-cream p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-ui font-semibold">Answer {n}</p>
        <div className="flex items-center gap-2">
          <TranslateButton
            compact
            busy={translate.busy}
            status={translate.status}
            error={translate.error}
            onClick={translateAnswer}
          />
          <Button kind="danger" aria-label={`Delete answer ${n}`} onClick={() => setConfirmOpen(true)}>
            Delete
          </Button>
        </div>
      </div>
      {confirmOpen ? (
        <ConfirmDeleteDialog
          title={`Delete answer ${n}?`}
          message={`Delete answer ${n}? This removes it from the question.`}
          confirmValue={confirmValue}
          actionLabel="Delete answer"
          onConfirm={() => {
            setConfirmOpen(false);
            onDelete();
          }}
          onClose={() => setConfirmOpen(false)}
        />
      ) : null}
      <div className="grid gap-3">
        <LangField
          id={`${prefix}-label`}
          label="Label"
          required
          maxLength={60}
          value={answer.label}
          errors={langErrorMap(errors, `${fieldPrefix}.label`)}
          onChange={(value) => set('label', value)}
        />
        <LangField
          id={`${prefix}-synonyms`}
          label="Synonyms"
          maxLength={200}
          value={answer.synonyms}
          errors={langErrorMap(errors, `${fieldPrefix}.synonyms`)}
          onChange={(value) => set('synonyms', value)}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id={`${prefix}-does`} label="What the answer does" error={errors[`${fieldPrefix}.does`]}>
            <Select
              id={`${prefix}-does`}
              className="w-full"
              value={answer.does}
              onChange={(event) => setDoes(event.target.value)}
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
      {answer.does === 'model' ? (
        <div className="mt-3">
          <Field id={`${prefix}-product`} label="Product (3D model)" error={errors[`${fieldPrefix}.productId`]}>
            <Select
              id={`${prefix}-product`}
              className="w-full"
              value={answer.productId || ''}
              onChange={(event) => set('productId', event.target.value)}
            >
              <option value="">Choose a product</option>
              {products.map((product) => (
                <option
                  key={product.id}
                  value={product.id}
                  disabled={!productHasModel(product)}
                >
                  {productLabel(product)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      ) : null}
      <NeedRows
        answerId={answer.id}
        needs={answer.needs}
        keys={needKeys}
        errors={errors}
        fieldPrefix={fieldPrefix}
        onChange={(needs) => set('needs', needs)}
      />
    </div>
  );
}

import { Field } from '../../../shared/ui/Field.jsx';
import { LangField } from '../../../shared/ui/LangField.jsx';
import { TextInput, controlClassName } from '../../../shared/ui/TextInput.jsx';
import { useTranslate } from '../hooks/useTranslate.js';
import { modelSizeLabel, nameErrorMap } from '../model/products.js';
import { applyNameTranslation, nameTranslateItems } from '../model/translate.js';
import { TranslateButton } from './TranslateButton.jsx';

function choices(models, knownModel) {
  const list = Array.isArray(models) ? models.slice() : [];
  if (knownModel?.id && !list.some((model) => model.id === knownModel.id)) list.unshift(knownModel);
  return list;
}

function chosenModel(modelId, models, knownModel) {
  if (!modelId) return null;
  return models.find((model) => model.id === modelId) || (knownModel?.id === modelId ? knownModel : null);
}

function typeChoices(types, typeId, knownType) {
  const list = Array.isArray(types) ? types.slice() : [];
  if (typeId && !list.some((type) => type.id === typeId)) {
    const name = knownType?.id === typeId && knownType.name ? knownType.name : 'Unknown type';
    list.unshift({ id: typeId, name });
  }
  return list;
}

export function ProductForm({
  idPrefix,
  values,
  errors,
  models,
  modelsUnavailable,
  types,
  typesUnavailable,
  knownModel,
  knownType,
  showSize = false,
  onChange,
}) {
  const options = choices(models, knownModel);
  const selected = chosenModel(values.modelId, options, knownModel);
  const typeOptions = typeChoices(types, values.typeId, knownType);
  const typeHint = typesUnavailable
    ? 'Types are unavailable right now'
    : typeOptions.length
      ? ''
      : 'Add a type on the Types tab.';

  const translate = useTranslate();

  function set(field, value) {
    onChange({ ...values, [field]: value });
  }

  async function translateName() {
    const result = await translate.run(nameTranslateItems(values.name), (items) => (
      applyNameTranslation(values.name, items)
    ));
    if (result) set('name', result.next);
  }

  return (
    <>
      <Field id={`${idPrefix}-sku`} label="SKU" error={errors.sku}>
        <TextInput
          id={`${idPrefix}-sku`}
          value={values.sku}
          maxLength={40}
          className="w-full"
          onChange={(event) => set('sku', event.target.value)}
        />
      </Field>
      <div className="mt-3">
        <LangField
          id={`${idPrefix}-name`}
          label="Name"
          required
          maxLength={120}
          value={values.name}
          errors={nameErrorMap(errors)}
          onChange={(value) => set('name', value)}
        />
        <div className="mt-2">
          <TranslateButton
            busy={translate.busy}
            status={translate.status}
            error={translate.error}
            onClick={translateName}
          />
        </div>
      </div>
      <Field id={`${idPrefix}-type`} label="Type" error={errors.typeId} hint={typeHint} className="mt-3">
        <select
          id={`${idPrefix}-type`}
          className={`${controlClassName({ invalid: Boolean(errors.typeId) })} w-full`}
          value={values.typeId || ''}
          disabled={typesUnavailable}
          aria-invalid={errors.typeId ? 'true' : undefined}
          onChange={(event) => set('typeId', event.target.value)}
        >
          <option value="">Select a type</option>
          {typeOptions.map((type) => (
            <option key={type.id} value={type.id}>{type.name}</option>
          ))}
        </select>
      </Field>
      <Field id={`${idPrefix}-price`} label="Price (€)" error={errors.priceEur} className="mt-3">
        <TextInput
          id={`${idPrefix}-price`}
          inputMode="decimal"
          value={values.priceEur}
          className="w-full"
          onChange={(event) => set('priceEur', event.target.value)}
        />
      </Field>
      <Field
        id={`${idPrefix}-model`}
        label="3D model"
        error={errors.modelId}
        hint={modelsUnavailable ? '3D models are unavailable right now' : ''}
        className="mt-3"
      >
        <select
          id={`${idPrefix}-model`}
          className={`${controlClassName({ invalid: Boolean(errors.modelId) })} w-full`}
          value={values.modelId || ''}
          disabled={modelsUnavailable}
          aria-invalid={errors.modelId ? 'true' : undefined}
          onChange={(event) => set('modelId', event.target.value)}
        >
          <option value="">None</option>
          {options.map((model) => (
            <option key={model.id} value={model.id}>{model.name}</option>
          ))}
        </select>
      </Field>
      {showSize ? <p className="m-0 text-ui text-muted">{modelSizeLabel(selected)}</p> : null}
    </>
  );
}

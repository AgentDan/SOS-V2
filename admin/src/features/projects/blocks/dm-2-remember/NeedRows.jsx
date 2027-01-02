import { Button } from '../../../../shared/ui/Button.jsx';
import { Field } from '../../../../shared/ui/Field.jsx';
import { Select } from '../../../../shared/ui/Select.jsx';
import { TextInput } from '../../../../shared/ui/TextInput.jsx';
import {
  emptyNeed,
  NEED_LEVELS,
  needFromKey,
  needKeyById,
  opsForKey,
} from './needs.js';

function usedKeys(needs, skipIndex) {
  return (needs || [])
    .map((item, index) => (index === skipIndex ? '' : item.key))
    .filter(Boolean);
}

function ValueField({ id, need, keyDef, error, onChange }) {
  if (keyDef?.valueType === 'boolean') {
    return (
      <Field id={id} label="Значение" error={error}>
        <Select
          id={id}
          className="w-full"
          value={need.value === false ? 'no' : 'yes'}
          onChange={(event) => onChange(event.target.value === 'yes')}
        >
          <option value="yes">да</option>
          <option value="no">нет</option>
        </Select>
      </Field>
    );
  }

  if (keyDef?.valueType === 'choice') {
    const options = Array.isArray(keyDef.options) ? keyDef.options : [];
    return (
      <Field id={id} label="Значение" error={error}>
        <Select
          id={id}
          className="w-full"
          value={need.value || ''}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </Select>
      </Field>
    );
  }

  return (
    <Field id={id} label={keyDef?.unit ? `Значение, ${keyDef.unit}` : 'Значение'} error={error}>
      <TextInput
        id={id}
        type="number"
        min="0"
        step="any"
        className="w-full"
        value={need.value === '' || need.value == null ? '' : String(need.value)}
        onChange={(event) => {
          const raw = event.target.value;
          onChange(raw === '' ? '' : Number(raw));
        }}
      />
    </Field>
  );
}

export function NeedRows({
  answerId,
  needs = [],
  keys = [],
  errors = {},
  fieldPrefix,
  onChange,
}) {
  const list = Array.isArray(needs) ? needs : [];
  const unused = keys.filter((item) => !list.some((need) => need.key === item.key));

  function setNeed(index, next) {
    onChange(list.map((item, itemIndex) => (itemIndex === index ? next : item)));
  }

  return (
    <div className="mt-3 grid gap-2">
      {list.map((need, index) => {
        const prefix = `${fieldPrefix}.needs.${index}`;
        const keyDef = needKeyById(keys, need.key);
        const taken = new Set(usedKeys(list, index));
        const rowId = `dialogue-answer-${answerId}-need-${index}`;
        return (
          <div key={`${answerId}-need-${index}`} className="grid gap-2 rounded-ctl border border-line p-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]">
            <Field id={`${rowId}-key`} label="Ключ" error={errors[`${prefix}.key`]}>
              <Select
                id={`${rowId}-key`}
                className="w-full"
                value={need.key}
                onChange={(event) => setNeed(index, needFromKey(keys, event.target.value, need))}
              >
                {!need.key ? <option value="">Выберите ключ</option> : null}
                {keys.filter((item) => item.key === need.key || !taken.has(item.key)).map((item) => (
                  <option key={item.key} value={item.key}>{item.label}</option>
                ))}
              </Select>
            </Field>
            <Field id={`${rowId}-op`} label="Условие" error={errors[`${prefix}.op`]}>
              <Select
                id={`${rowId}-op`}
                className="w-full"
                value={need.op}
                onChange={(event) => setNeed(index, { ...need, op: event.target.value })}
              >
                {opsForKey(keyDef).map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </Select>
            </Field>
            <ValueField
              id={`${rowId}-value`}
              need={need}
              keyDef={keyDef}
              error={errors[`${prefix}.value`]}
              onChange={(value) => setNeed(index, { ...need, value })}
            />
            <Field id={`${rowId}-level`} label="Уверенность" error={errors[`${prefix}.level`]}>
              <Select
                id={`${rowId}-level`}
                className="w-full"
                value={need.level || 'high'}
                onChange={(event) => setNeed(index, { ...need, level: event.target.value })}
              >
                {NEED_LEVELS.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end">
              <Button
                kind="danger"
                aria-label={`Удалить потребность ${index + 1}`}
                onClick={() => onChange(list.filter((_, itemIndex) => itemIndex !== index))}
              >
                Удалить
              </Button>
            </div>
          </div>
        );
      })}
      {errors[`${fieldPrefix}.needs`] ? (
        <p className="m-0 text-ui text-danger" role="alert">{errors[`${fieldPrefix}.needs`]}</p>
      ) : null}
      <div>
        <Button
          kind="secondary"
          disabled={!unused.length}
          onClick={() => onChange([...list, emptyNeed(keys, list.map((item) => item.key))])}
        >
          + Потребность
        </Button>
      </div>
    </div>
  );
}

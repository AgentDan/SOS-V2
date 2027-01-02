const NUMBER_OPS = [
  { id: '>=', label: '≥' },
  { id: '=', label: '=' },
  { id: '<=', label: '≤' },
];

const EQUAL_OP = [{ id: '=', label: '=' }];

export const NEED_LEVELS = [
  { id: 'high', label: 'Клиент сказал прямо' },
  { id: 'medium', label: 'Следует из ответа' },
  { id: 'low', label: 'Догадка' },
];

const LEVEL_IDS = new Set(NEED_LEVELS.map((item) => item.id));

export function needKeyById(keys, key) {
  return (Array.isArray(keys) ? keys : []).find((item) => item.key === key) || null;
}

export function opsForKey(keyDef) {
  if (keyDef?.valueType === 'number') return NUMBER_OPS;
  return EQUAL_OP;
}

export function emptyNeed(keys, usedKeys = []) {
  const used = new Set(usedKeys);
  const keyDef = (Array.isArray(keys) ? keys : []).find((item) => !used.has(item.key)) || keys?.[0] || null;
  return {
    key: keyDef?.key || '',
    op: keyDef?.valueType === 'number' ? '>=' : '=',
    value: defaultValue(keyDef),
    level: 'high',
  };
}

export function defaultValue(keyDef) {
  if (!keyDef) return '';
  if (keyDef.valueType === 'boolean') return true;
  if (keyDef.valueType === 'choice') return keyDef.options?.[0] || '';
  return '';
}

export function needFromKey(keys, key, current = {}) {
  const keyDef = needKeyById(keys, key);
  const ops = opsForKey(keyDef).map((item) => item.id);
  const op = ops.includes(current.op) ? current.op : (keyDef?.valueType === 'number' ? '>=' : '=');
  let value = current.value;
  if (!keyDef) value = '';
  else if (keyDef.valueType === 'boolean') value = value === false ? false : true;
  else if (keyDef.valueType === 'choice') {
    value = Array.isArray(keyDef.options) && keyDef.options.includes(value) ? value : (keyDef.options?.[0] || '');
  } else if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    value = '';
  }
  return {
    key: keyDef?.key || key || '',
    op,
    value,
    level: LEVEL_IDS.has(current.level) ? current.level : 'high',
  };
}

export function copyNeeds(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => ({
    key: typeof item?.key === 'string' ? item.key : '',
    op: typeof item?.op === 'string' ? item.op : '=',
    value: item?.value,
    level: LEVEL_IDS.has(item?.level) ? item.level : 'high',
  }));
}

export function formatNeedValue(need, keyDef) {
  if (keyDef?.valueType === 'boolean') return need.value === true ? 'да' : 'нет';
  if (need.value == null || need.value === '') return '';
  return String(need.value);
}

export function formatNeedLine(need, keys) {
  if (!need || typeof need !== 'object') return '';
  const keyDef = needKeyById(keys, need.key);
  const label = keyDef?.label || need.key || '';
  const value = formatNeedValue(need, keyDef);
  const unit = keyDef?.unit ? ` ${keyDef.unit}` : '';
  const op = need.op || '=';
  const level = need.level || 'high';
  return `${label} ${op} ${value}${unit} · ${level}`.replace(/\s+/g, ' ').trim();
}

export function needErrors(card, keys) {
  const errors = {};
  const list = Array.isArray(keys) ? keys : [];
  (card?.answers || []).forEach((answer, answerIndex) => {
    const needs = answer?.needs;
    if (needs == null) return;
    if (!Array.isArray(needs)) {
      errors[`answers.${answerIndex}.needs`] = 'Потребности должны быть списком';
      return;
    }
    const seen = new Set();
    needs.forEach((item, needIndex) => {
      const prefix = `answers.${answerIndex}.needs.${needIndex}`;
      const key = typeof item?.key === 'string' ? item.key.trim() : '';
      const keyDef = needKeyById(list, key);
      if (!key) errors[`${prefix}.key`] = 'Укажите ключ потребности';
      else if (!keyDef) errors[`${prefix}.key`] = 'Такого ключа нет в списке';
      else if (seen.has(key)) errors[`${prefix}.key`] = 'Этот ключ уже указан в этом ответе';
      else seen.add(key);

      const op = typeof item?.op === 'string' ? item.op.trim() : '';
      if (keyDef?.valueType === 'number') {
        if (op !== '>=' && op !== '=' && op !== '<=') {
          errors[`${prefix}.op`] = 'Условие должно быть ≥, = или ≤';
        }
      } else if (keyDef && op !== '=') {
        errors[`${prefix}.op`] = 'Для этого ключа условие только =';
      }

      if (keyDef?.valueType === 'number') {
        const number = typeof item?.value === 'number' ? item.value : Number(item?.value);
        if (!Number.isFinite(number) || number <= 0) {
          errors[`${prefix}.value`] = 'Значение должно быть числом больше нуля';
        }
      } else if (keyDef?.valueType === 'boolean') {
        if (item?.value !== true && item?.value !== false) {
          errors[`${prefix}.value`] = 'Выберите да или нет';
        }
      } else if (keyDef?.valueType === 'choice') {
        const options = Array.isArray(keyDef.options) ? keyDef.options : [];
        if (!options.includes(item?.value)) {
          errors[`${prefix}.value`] = 'Выберите один из вариантов';
        }
      }

      const level = item?.level == null || item.level === '' ? 'high' : item.level;
      if (!LEVEL_IDS.has(level)) errors[`${prefix}.level`] = 'Уверенность должна быть high, medium или low';
    });
  });
  return errors;
}

export function normalizeNeedValue(need, keys) {
  const keyDef = needKeyById(keys, need.key);
  if (keyDef?.valueType === 'number') {
    const number = typeof need.value === 'number' ? need.value : Number(need.value);
    return Number.isFinite(number) ? number : need.value;
  }
  if (keyDef?.valueType === 'boolean') return need.value === true;
  return need.value;
}

export function needsForSave(needs, keys) {
  return copyNeeds(needs).map((item) => ({
    key: item.key,
    op: item.op,
    value: normalizeNeedValue(item, keys),
    level: item.level || 'high',
  }));
}

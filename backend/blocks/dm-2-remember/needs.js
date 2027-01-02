import { needKeyById } from './need-keys.js';

const NUMBER_OPS = new Set(['>=', '=', '<=']);
const LEVELS = new Set(['high', 'medium', 'low']);

function fail(message, field) {
  const error = new Error(message);
  error.code = 'FIELD';
  error.field = field;
  throw error;
}

function trimString(value) {
  return typeof value === 'string' ? value.trim() : value;
}

export function publicNeeds(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      key: item.key,
      op: item.op,
      value: item.value,
      level: item.level,
    }));
}

function readOp(value, keyDef, field) {
  const op = trimString(value);
  if (keyDef.valueType === 'number') {
    if (!NUMBER_OPS.has(op)) fail('Need condition must be >=, = or <=', field);
    return op;
  }
  if (op !== '=') fail('Need condition must be =', field);
  return '=';
}

function readNumberValue(value, field) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    fail('Need value must be a number greater than 0', field);
  }
  return value;
}

function readBooleanValue(value, field) {
  if (value !== true && value !== false) fail('Need value must be yes or no', field);
  return value;
}

function readChoiceValue(value, keyDef, field) {
  const choice = trimString(value);
  const options = Array.isArray(keyDef.options) ? keyDef.options : [];
  if (typeof choice !== 'string' || !options.includes(choice)) {
    fail('Need value must be one of the listed options', field);
  }
  return choice;
}

function readValue(value, keyDef, field) {
  if (keyDef.valueType === 'number') return readNumberValue(value, field);
  if (keyDef.valueType === 'boolean') return readBooleanValue(value, field);
  return readChoiceValue(value, keyDef, field);
}

function readLevel(value, field) {
  if (value == null || value === '') return 'high';
  const level = trimString(value);
  if (!LEVELS.has(level)) fail('Need confidence must be high, medium or low', field);
  return level;
}

export function readNeeds(value, prefix) {
  if (value == null) return [];
  if (!Array.isArray(value)) fail('Needs must be a list', `${prefix}.needs`);
  const seen = new Set();
  const needs = [];
  for (let index = 0; index < value.length; index += 1) {
    const item = value[index];
    const itemPrefix = `${prefix}.needs.${index}`;
    const source = item && typeof item === 'object' ? item : {};
    const key = typeof source.key === 'string' ? source.key.trim() : '';
    if (!key) fail('Need key is required', `${itemPrefix}.key`);
    const keyDef = needKeyById(key);
    if (!keyDef) fail('Need key is not in the list', `${itemPrefix}.key`);
    if (seen.has(key)) fail('This need key is already used in this answer', `${itemPrefix}.key`);
    seen.add(key);
    needs.push({
      key,
      op: readOp(source.op, keyDef, `${itemPrefix}.op`),
      value: readValue(source.value, keyDef, `${itemPrefix}.value`),
      level: readLevel(source.level, `${itemPrefix}.level`),
    });
  }
  return needs;
}

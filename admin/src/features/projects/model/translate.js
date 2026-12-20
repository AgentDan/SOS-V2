import { asTexts } from '../../../shared/lang.js';

function needsTranslate(value) {
  const map = asTexts(value);
  return Boolean(map.ru.trim()) && (!map.en.trim() || !map.sr.trim());
}

function collectItems(entries) {
  const items = [];
  for (const [key, value, kind] of entries) {
    if (!needsTranslate(value)) continue;
    items.push({ key, text: asTexts(value).ru.trim(), kind });
  }
  return items;
}

export function questionTranslateItems(card) {
  return collectItems([
    ['text', card?.text, 'text'],
    ['hint', card?.hint, 'hint'],
    ['why', card?.why, 'why'],
  ]);
}

export function answerTranslateItems(answer) {
  return collectItems([
    ['label', answer?.label, 'label'],
    ['synonyms', answer?.synonyms, 'synonyms'],
  ]);
}

export function nameTranslateItems(name) {
  if (!needsTranslate(name)) return [];
  return [{ key: 'name', text: asTexts(name).ru.trim(), kind: 'name' }];
}

function fillEmpty(value, translated) {
  const map = asTexts(value);
  let filled = 0;
  const next = { ...map };
  if (!next.en.trim() && translated?.en) {
    next.en = translated.en;
    filled += 1;
  }
  if (!next.sr.trim() && translated?.sr) {
    next.sr = translated.sr;
    filled += 1;
  }
  return { next, filled };
}

export function applyQuestionTranslations(card, items) {
  const byKey = new Map((items || []).map((item) => [item.key, item]));
  let filled = 0;
  const next = { ...card };
  for (const field of ['text', 'hint', 'why']) {
    const result = fillEmpty(card[field], byKey.get(field));
    next[field] = result.next;
    filled += result.filled;
  }
  return { card: next, filled };
}

export function applyAnswerTranslations(answer, items) {
  const byKey = new Map((items || []).map((item) => [item.key, item]));
  const label = fillEmpty(answer.label, byKey.get('label'));
  const synonyms = fillEmpty(answer.synonyms, byKey.get('synonyms'));
  return {
    answer: { ...answer, label: label.next, synonyms: synonyms.next },
    filled: label.filled + synonyms.filled,
  };
}

export function applyNameTranslation(name, items) {
  const found = (items || []).find((item) => item.key === 'name');
  return fillEmpty(name, found);
}

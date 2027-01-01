import { allTexts } from '../../i18n/texts.js';

function normalizeText(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function synonymParts(synonyms) {
  if (typeof synonyms !== 'string' || !synonyms.trim()) return [];
  return synonyms
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

export function matchingAnswers(question, text) {
  const needle = normalizeText(text);
  if (!needle) return [];
  return (question.answers || []).filter((answer) => {
    if (allTexts(answer.label).some((label) => normalizeText(label) === needle)) return true;
    return allTexts(answer.synonyms).some((synonyms) => synonymParts(synonyms).includes(needle));
  });
}

export function matchSynonyms(packet, ctx) {
  const matches = matchingAnswers(ctx.current, packet.payload?.text);
  ctx.matches = matches;
  if (matches.length !== 1) ctx.unresolved = true;
  return {
    ...packet,
    matches: matches.map((answer) => answer.id),
  };
}

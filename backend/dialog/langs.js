import { allTexts, asTexts, LANGS, pick, PRIMARY, readLang } from '../i18n/texts.js';

export { LANGS, PRIMARY, readLang };
export { asTexts as asLangMap, pick as pickLang, allTexts as langValues };

export function emptyLangMap() {
  return { ru: '', en: '', sr: '' };
}

export function trimLangMap(value) {
  const map = asTexts(value);
  return {
    ru: map.ru.trim(),
    en: map.en.trim(),
    sr: map.sr.trim(),
  };
}

export function hasLangText(value) {
  return allTexts(value).length > 0;
}

export function localizeQuestion(question, lang) {
  if (!question) return null;
  return {
    ...question,
    text: pick(question.text, lang),
    hint: pick(question.hint, lang),
    why: pick(question.why, lang),
    answers: Array.isArray(question.answers)
      ? question.answers.map((answer) => ({
        ...answer,
        label: pick(answer.label, lang),
        synonyms: pick(answer.synonyms, lang),
      }))
      : [],
  };
}

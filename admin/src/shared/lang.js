export const LANGS = ['ru', 'en', 'sr'];
export const PRIMARY = 'ru';
export const LANG_BADGES = { ru: 'RU', en: 'EN', sr: 'SR' };

function asString(value) {
  return typeof value === 'string' ? value : '';
}

export function emptyTexts() {
  return { ru: '', en: '', sr: '' };
}

export function asTexts(value) {
  if (typeof value === 'string') return { ru: value, en: '', sr: '' };
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return {
      ru: asString(value.ru),
      en: asString(value.en),
      sr: asString(value.sr),
    };
  }
  return emptyTexts();
}

export function isFilled(value) {
  const map = asTexts(value);
  return LANGS.every((lang) => map[lang].trim());
}

export function missing(value) {
  const map = asTexts(value);
  return LANGS.filter((lang) => !map[lang].trim());
}

export function pick(value, lang = PRIMARY) {
  const map = asTexts(value);
  const wanted = LANGS.includes(lang) ? lang : PRIMARY;
  if (map[wanted].trim()) return map[wanted];
  if (map[PRIMARY].trim()) return map[PRIMARY];
  for (const code of LANGS) {
    if (map[code].trim()) return map[code];
  }
  return '';
}

export function allTexts(value) {
  const map = asTexts(value);
  return LANGS.map((lang) => map[lang]).filter((text) => text.trim());
}

export function setLangValue(value, lang, next) {
  return { ...asTexts(value), [lang]: next };
}

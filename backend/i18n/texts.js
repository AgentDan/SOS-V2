export const LANGS = ['ru', 'en', 'sr'];
export const PRIMARY = 'ru';

function fail(message, field) {
  const error = new Error(message);
  error.code = 'FIELD';
  error.field = field;
  throw error;
}

function asString(value) {
  return typeof value === 'string' ? value : '';
}

function isBlank(value) {
  return asString(value).trim() === '';
}

export function emptyTexts() {
  return { ru: '', en: '', sr: '' };
}

export function asTexts(value) {
  if (typeof value === 'string') {
    return { ru: value, en: '', sr: '' };
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return {
      ru: asString(value.ru),
      en: asString(value.en),
      sr: asString(value.sr),
    };
  }
  return emptyTexts();
}

export function readLang(raw) {
  const lang = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return LANGS.includes(lang) ? lang : PRIMARY;
}

export function pick(value, lang) {
  const map = asTexts(value);
  const wanted = readLang(lang);
  if (!isBlank(map[wanted])) return map[wanted];
  if (!isBlank(map[PRIMARY])) return map[PRIMARY];
  for (const code of LANGS) {
    if (!isBlank(map[code])) return map[code];
  }
  return '';
}

export function allTexts(value) {
  const map = asTexts(value);
  return LANGS.map((lang) => map[lang]).filter((text) => text.trim());
}

export function missingLangs(value) {
  const map = asTexts(value);
  return LANGS.filter((lang) => isBlank(map[lang]));
}

function trimTexts(value) {
  const map = asTexts(value);
  return {
    ru: map.ru.trim(),
    en: map.en.trim(),
    sr: map.sr.trim(),
  };
}

function firstEmpty(map, langs = LANGS) {
  return langs.find((lang) => isBlank(map[lang])) || langs[0];
}

export function readTexts(value, { field, label, max, required, lenient = false } = {}) {
  const map = trimTexts(value);
  const langs = lenient ? [PRIMARY] : LANGS;

  if (required) {
    const empty = langs.find((lang) => isBlank(map[lang]));
    if (empty) {
      fail(
        lenient ? `${label} is required` : `${label} is required in all 3 languages`,
        `${field}.${empty}`,
      );
    }
  } else if (!lenient) {
    const filled = LANGS.filter((lang) => !isBlank(map[lang]));
    if (filled.length > 0 && filled.length < LANGS.length) {
      fail(
        `${label} must be filled in all 3 languages or left empty`,
        `${field}.${firstEmpty(map)}`,
      );
    }
  }

  for (const lang of LANGS) {
    if (map[lang].length > max) {
      fail(`${label} must be ${max} characters or fewer`, `${field}.${lang}`);
    }
  }

  return map;
}

const KINDS = new Set(['text', 'hint', 'why', 'label', 'synonyms', 'name']);
const MAX_ITEMS = 60;
const MAX_TEXT = 400;
const TRY_LIMIT = 20;
const TRY_WINDOW_MS = 60_000;

const KIND_MAX = {
  label: 60,
  synonyms: 200,
  name: 120,
  text: 300,
  hint: 300,
  why: 300,
};

const CHECK_MESSAGES = {
  no_key: 'The API key is not set on the server',
  unauthorized: 'OpenAI rejected the API key',
  model_not_found: 'This model was not found for your account',
  rate_limited: 'OpenAI is limiting requests, try again later',
  timeout: 'OpenAI did not answer in time',
  unreachable: 'Could not reach OpenAI',
  provider_error: 'OpenAI returned an error',
};

function fail(message, field) {
  const error = new Error(message);
  error.code = 'FIELD';
  if (field) error.field = field;
  throw error;
}

function rateFail() {
  const error = new Error('Too many tries, wait a minute');
  error.code = 'RATE';
  throw error;
}

function clipWords(text, max) {
  const value = typeof text === 'string' ? text.trim() : '';
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const space = cut.lastIndexOf(' ');
  if (space > 0) return cut.slice(0, space).trim();
  return cut.trim();
}

function readItems(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_ITEMS) {
    fail('Send 1 to 60 texts to translate');
  }
  const seen = new Set();
  const items = [];
  for (const item of value) {
    const source = item && typeof item === 'object' && !Array.isArray(item) ? item : {};
    const key = typeof source.key === 'string' ? source.key.trim() : '';
    if (!key) fail('Each text needs a key');
    if (seen.has(key)) fail('Each text key must be unique');
    seen.add(key);
    const text = typeof source.text === 'string' ? source.text.trim() : '';
    if (!text) fail('Each text must be 1 to 400 characters');
    if (text.length > MAX_TEXT) fail('Each text must be 1 to 400 characters');
    if (!KINDS.has(source.kind)) fail('Each text kind must be text, hint, why, label, synonyms or name');
    items.push({ key, text, kind: source.kind });
  }
  return items;
}

export function createTranslateService({ settings, openai }) {
  const tries = new Map();

  function allowTry(login) {
    const now = Date.now();
    const recent = (tries.get(login) || []).filter((stamp) => now - stamp < TRY_WINDOW_MS);
    if (recent.length >= TRY_LIMIT) {
      tries.set(login, recent);
      return false;
    }
    recent.push(now);
    tries.set(login, recent);
    return true;
  }

  return {
    async translate({ items, login }) {
      const cleaned = readItems(items);
      const current = await settings.get();
      if (!current.model) fail('Set an AI model first (AI tab)');
      if (openai.keyConfigured() !== true) fail('The API key is not set on the server');
      if (!allowTry(login)) rateFail();

      let result;
      try {
        result = await openai.translate({
          model: current.model,
          items: cleaned,
          to: ['en', 'sr'],
          timeoutMs: current.waitSeconds * 1000,
        });
      } catch {
        fail(CHECK_MESSAGES.provider_error);
      }

      if (result?.ok !== true) {
        const reason = Object.prototype.hasOwnProperty.call(CHECK_MESSAGES, result?.reason)
          ? result.reason
          : 'provider_error';
        const message = reason === 'timeout'
          ? `OpenAI did not answer within ${current.waitSeconds} seconds`
          : CHECK_MESSAGES[reason];
        fail(message);
      }

      const byKey = new Map((result.items || []).map((item) => [item.key, item]));
      return {
        items: cleaned.map((item) => {
          const found = byKey.get(item.key);
          const max = KIND_MAX[item.kind] || 300;
          const en = clipWords(found?.en, max);
          const sr = clipWords(found?.sr, max);
          return { key: item.key, en, sr };
        }),
      };
    },
  };
}

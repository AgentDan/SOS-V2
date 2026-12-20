import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROMPT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'prompts');
const PROMPT_PATH = path.join(PROMPT_DIR, 'choose-outcome.txt');
const TRANSLATE_PROMPT_PATH = path.join(PROMPT_DIR, 'translate.txt');

const REPLY_KEYS = ['outcome', 'optionIndex', 'number', 'commandAction', 'commandObject', 'confidence'];

const REPLY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    outcome: { type: 'string', enum: ['option', 'number', 'command', 'question', 'unclear'] },
    optionIndex: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
    number: { anyOf: [{ type: 'number' }, { type: 'null' }] },
    commandAction: {
      anyOf: [
        { type: 'string', enum: ['add', 'delete', 'change', 'move'] },
        { type: 'null' },
      ],
    },
    commandObject: { anyOf: [{ type: 'string', maxLength: 60 }, { type: 'null' }] },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
  },
  required: REPLY_KEYS,
};

function readKey(getKey) {
  const value = getKey();
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed ? trimmed : '';
}

function resolveBaseUrl(baseUrl) {
  const raw = baseUrl !== undefined && baseUrl !== null && baseUrl !== ''
    ? baseUrl
    : (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1');
  return String(raw).replace(/\/+$/, '');
}

function isTimeout(err) {
  const name = err?.name;
  const cause = err?.cause?.name;
  return name === 'AbortError' || name === 'TimeoutError' || cause === 'AbortError' || cause === 'TimeoutError';
}

async function discard(response) {
  try {
    if (response?.body?.cancel) await response.body.cancel();
  } catch {
    // The body is never read, logged, or returned.
  }
}

function failed(started, reason) {
  return { ok: false, ms: Date.now() - started, reason };
}

function reasonForStatus(status) {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 404) return 'model_not_found';
  if (status === 429) return 'rate_limited';
  return 'provider_error';
}

function systemPrompt() {
  return fs.readFileSync(PROMPT_PATH, 'utf8').trim();
}

function translatePrompt() {
  return fs.readFileSync(TRANSLATE_PROMPT_PATH, 'utf8').trim();
}

const TRANSLATE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          key: { type: 'string' },
          en: { type: 'string' },
          sr: { type: 'string' },
        },
        required: ['key', 'en', 'sr'],
      },
    },
  },
  required: ['items'],
};

function readTranslateReply(text) {
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    return null;
  }
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') return null;
  let reply;
  try {
    reply = JSON.parse(content);
  } catch {
    return null;
  }
  if (!reply || typeof reply !== 'object' || Array.isArray(reply) || !Array.isArray(reply.items)) {
    return null;
  }
  const items = [];
  for (const item of reply.items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    if (typeof item.key !== 'string' || typeof item.en !== 'string' || typeof item.sr !== 'string') {
      return null;
    }
    items.push({ key: item.key, en: item.en, sr: item.sr });
  }
  return items;
}

function userMessage(options, phrase) {
  const lines = [];
  if (options.length) {
    options.forEach((option, index) => {
      lines.push(`${index + 1}. ${option}`);
    });
    lines.push('');
  }
  lines.push('<<<PHRASE');
  lines.push(phrase);
  lines.push('PHRASE>>>');
  return lines.join('\n');
}

function readReply(text) {
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    return null;
  }
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') return null;
  let reply;
  try {
    reply = JSON.parse(content);
  } catch {
    return null;
  }
  if (!reply || typeof reply !== 'object' || Array.isArray(reply)) return null;
  if (REPLY_KEYS.some((key) => !Object.prototype.hasOwnProperty.call(reply, key))) return null;
  return {
    outcome: reply.outcome,
    optionIndex: reply.optionIndex,
    number: reply.number,
    commandAction: reply.commandAction,
    commandObject: reply.commandObject,
    confidence: reply.confidence,
  };
}

export function createOpenAiClient({
  getKey = () => process.env.OPENAI_API_KEY,
  baseUrl,
  timeoutMs = 10000,
  fetchImpl = globalThis.fetch,
} = {}) {
  function keyConfigured() {
    return readKey(getKey) !== '';
  }

  async function checkModel(model) {
    const started = Date.now();
    const key = readKey(getKey);
    if (!key) return failed(started, 'no_key');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    try {
      const url = `${resolveBaseUrl(baseUrl)}/models/${encodeURIComponent(model)}`;
      const response = await fetchImpl(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${key}` },
        signal: controller.signal,
      });
      await discard(response);
      const ms = Date.now() - started;
      if (response.ok) return { ok: true, ms };
      return { ok: false, ms, reason: reasonForStatus(response.status) };
    } catch (err) {
      return failed(started, isTimeout(err) ? 'timeout' : 'unreachable');
    } finally {
      clearTimeout(timer);
    }
  }

  async function chooseOutcome({ model, phrase, options, timeoutMs: attemptTimeout }) {
    const started = Date.now();
    const key = readKey(getKey);
    if (!key) return failed(started, 'no_key');

    const limit = attemptTimeout ?? timeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), limit);
    if (typeof timer.unref === 'function') timer.unref();

    try {
      const response = await fetchImpl(`${resolveBaseUrl(baseUrl)}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt() },
            { role: 'user', content: userMessage(Array.isArray(options) ? options : [], phrase) },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'choose_outcome',
              strict: true,
              schema: REPLY_SCHEMA,
            },
          },
        }),
        signal: controller.signal,
      });
      const ms = Date.now() - started;
      if (!response.ok) {
        await discard(response);
        return { ok: false, ms, reason: reasonForStatus(response.status) };
      }
      const reply = readReply(await response.text());
      if (!reply) return { ok: false, ms: Date.now() - started, reason: 'provider_error' };
      return { ok: true, ms: Date.now() - started, reply };
    } catch (err) {
      return failed(started, isTimeout(err) ? 'timeout' : 'unreachable');
    } finally {
      clearTimeout(timer);
    }
  }

  async function translate({ model, items, to, timeoutMs: attemptTimeout }) {
    const started = Date.now();
    const key = readKey(getKey);
    if (!key) return failed(started, 'no_key');

    const limit = attemptTimeout ?? timeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), limit);
    if (typeof timer.unref === 'function') timer.unref();

    try {
      const response = await fetchImpl(`${resolveBaseUrl(baseUrl)}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: translatePrompt() },
            {
              role: 'user',
              content: JSON.stringify({
                items: Array.isArray(items) ? items : [],
                to: Array.isArray(to) ? to : ['en', 'sr'],
              }),
            },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'translate_texts',
              strict: true,
              schema: TRANSLATE_SCHEMA,
            },
          },
        }),
        signal: controller.signal,
      });
      const ms = Date.now() - started;
      if (!response.ok) {
        await discard(response);
        return { ok: false, ms, reason: reasonForStatus(response.status) };
      }
      const translated = readTranslateReply(await response.text());
      if (!translated) return { ok: false, ms: Date.now() - started, reason: 'provider_error' };
      return { ok: true, ms: Date.now() - started, items: translated };
    } catch (err) {
      return failed(started, isTimeout(err) ? 'timeout' : 'unreachable');
    } finally {
      clearTimeout(timer);
    }
  }

  return { keyConfigured, checkModel, chooseOutcome, translate };
}

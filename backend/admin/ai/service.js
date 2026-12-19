import { decide, validateReply } from '../../ai/threshold.js';

const MODEL_PATTERN = /^[A-Za-z0-9._:/-]{1,100}$/;
const TRY_LIMIT = 10;
const TRY_WINDOW_MS = 60_000;

const CHECK_MESSAGES = {
  ok: 'OpenAI answered and the model was found',
  no_key: 'The API key is not set on the server',
  unauthorized: 'OpenAI rejected the API key',
  model_not_found: 'This model was not found for your account',
  rate_limited: 'OpenAI is limiting requests, try again later',
  timeout: 'OpenAI did not answer in time',
  unreachable: 'Could not reach OpenAI',
  provider_error: 'OpenAI returned an error',
};

const UNAVAILABLE = 'AI is unavailable: the system shows the answer buttons';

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

function isUnit(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

function isWait(value) {
  return Number.isInteger(value) && value >= 1 && value <= 30;
}

function understoodText(reply, options) {
  if (reply.outcome === 'option') return options[reply.optionIndex - 1];
  if (reply.outcome === 'number') return String(reply.number);
  if (reply.outcome === 'command') return `${reply.commandAction} ${reply.commandObject}`;
  if (reply.outcome === 'question') return 'a question';
  return '';
}

function decisionText(decision, reply, options) {
  if (decision === 'accept') return 'The system accepts this answer';
  if (decision === 'confirm') {
    return `The system asks the client: “Did I understand correctly: ${understoodText(reply, options)}?” with Yes and No buttons`;
  }
  return 'The system shows the answer buttons';
}

function tryFailure(ms, reason, waitSeconds) {
  const known = Object.prototype.hasOwnProperty.call(CHECK_MESSAGES, reason) ? reason : 'provider_error';
  const message = known === 'timeout'
    ? `OpenAI did not answer within ${waitSeconds} seconds`
    : CHECK_MESSAGES[known];
  return {
    ok: false,
    ms,
    message,
    decision: 'buttons',
    decisionText: UNAVAILABLE,
  };
}

export function createAiService({ settings, openai }) {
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

  function present(stored) {
    return {
      provider: 'openai',
      model: stored.model,
      enabled: stored.enabled,
      highConfidence: stored.highConfidence,
      mediumConfidence: stored.mediumConfidence,
      waitSeconds: stored.waitSeconds,
      keyConfigured: openai.keyConfigured() === true,
      updatedBy: stored.updatedBy,
      updatedAt: stored.updatedAt,
    };
  }

  return {
    async get() {
      return present(await settings.get());
    },

    async update({ model, enabled, highConfidence, mediumConfidence, waitSeconds, updatedBy }) {
      const hasModel = model !== undefined;
      const hasEnabled = enabled !== undefined;
      const hasHigh = highConfidence !== undefined;
      const hasMedium = mediumConfidence !== undefined;
      const hasWait = waitSeconds !== undefined;
      if (!hasModel && !hasEnabled && !hasHigh && !hasMedium && !hasWait) fail('Nothing to change');

      const current = await settings.get();
      let nextModel = current.model;
      let nextEnabled = current.enabled;
      let nextHigh = current.highConfidence;
      let nextMedium = current.mediumConfidence;
      let nextWait = current.waitSeconds;

      if (hasModel) {
        if (typeof model !== 'string' || !MODEL_PATTERN.test(model)) {
          fail('Use 1 to 100 characters: letters, digits, and . _ : / -', 'model');
        }
        nextModel = model;
      }

      if (hasEnabled) {
        if (typeof enabled !== 'boolean') fail('Enabled must be true or false', 'enabled');
        nextEnabled = enabled;
      }

      if (nextEnabled && !nextModel) fail('Set a model name first', 'model');

      if (hasHigh) {
        if (!isUnit(highConfidence)) fail('High confidence must be a number from 0 to 1', 'highConfidence');
        nextHigh = highConfidence;
      }
      if (hasMedium) {
        if (!isUnit(mediumConfidence)) fail('Medium confidence must be a number from 0 to 1', 'mediumConfidence');
        nextMedium = mediumConfidence;
      }
      if ((hasHigh || hasMedium) && nextMedium >= nextHigh) {
        fail('Medium must be lower than high', 'mediumConfidence');
      }

      if (hasWait) {
        if (!isWait(waitSeconds)) fail('Wait must be a whole number from 1 to 30', 'waitSeconds');
        nextWait = waitSeconds;
      }

      const patch = { updatedBy };
      if (hasModel) patch.model = nextModel;
      if (hasEnabled) patch.enabled = nextEnabled;
      if (hasHigh) patch.highConfidence = nextHigh;
      if (hasMedium) patch.mediumConfidence = nextMedium;
      if (hasWait) patch.waitSeconds = nextWait;
      return present(await settings.save(patch));
    },

    async check() {
      const current = await settings.get();
      if (!current.model) fail('Set a model name first');

      let result;
      try {
        result = await openai.checkModel(current.model);
      } catch {
        return { ok: false, ms: 0, message: CHECK_MESSAGES.provider_error };
      }

      const ms = Number.isFinite(result?.ms) ? result.ms : 0;
      if (result?.ok === true) {
        return { ok: true, ms, message: CHECK_MESSAGES.ok };
      }
      const reason = Object.prototype.hasOwnProperty.call(CHECK_MESSAGES, result?.reason)
        ? result.reason
        : 'provider_error';
      return { ok: false, ms, message: CHECK_MESSAGES[reason] };
    },

    async tryPhrase({ phrase, options, login }) {
      if (typeof phrase !== 'string' || phrase.trim().length < 1 || phrase.trim().length > 300) {
        fail('Phrase must be 1 to 300 characters', 'phrase');
      }
      if (!Array.isArray(options) || options.length > 10) {
        fail('Enter up to 10 options of 1 to 80 characters', 'options');
      }
      const cleanedOptions = [];
      for (const option of options) {
        if (typeof option !== 'string') fail('Enter up to 10 options of 1 to 80 characters', 'options');
        const value = option.trim();
        if (value.length < 1 || value.length > 80) {
          fail('Enter up to 10 options of 1 to 80 characters', 'options');
        }
        cleanedOptions.push(value);
      }

      const current = await settings.get();
      if (!current.model) fail('Set a model name first');
      if (!allowTry(login)) rateFail();

      const cleanedPhrase = phrase.trim();
      let result;
      try {
        result = await openai.chooseOutcome({
          model: current.model,
          phrase: cleanedPhrase,
          options: cleanedOptions,
          timeoutMs: current.waitSeconds * 1000,
        });
      } catch {
        return tryFailure(0, 'provider_error', current.waitSeconds);
      }

      const ms = Number.isFinite(result?.ms) ? result.ms : 0;
      if (result?.ok !== true) {
        return tryFailure(ms, result?.reason, current.waitSeconds);
      }

      const reply = validateReply(result.reply, cleanedOptions.length);
      const decision = decide(reply, {
        high: current.highConfidence,
        medium: current.mediumConfidence,
      });
      return {
        ok: true,
        ms,
        outcome: reply.outcome,
        optionIndex: reply.outcome === 'option' ? reply.optionIndex : null,
        optionText: reply.outcome === 'option' ? cleanedOptions[reply.optionIndex - 1] : null,
        number: reply.outcome === 'number' ? reply.number : null,
        command: reply.outcome === 'command'
          ? { action: reply.commandAction, object: reply.commandObject }
          : null,
        confidence: reply.confidence,
        decision,
        decisionText: decisionText(decision, reply, cleanedOptions),
      };
    },
  };
}

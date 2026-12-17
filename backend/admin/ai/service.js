const MODEL_PATTERN = /^[A-Za-z0-9._:/-]{1,100}$/;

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

function fail(message, field) {
  const error = new Error(message);
  error.code = 'FIELD';
  if (field) error.field = field;
  throw error;
}

export function createAiService({ settings, openai }) {
  function present(stored) {
    return {
      provider: 'openai',
      model: stored.model,
      enabled: stored.enabled,
      keyConfigured: openai.keyConfigured() === true,
      updatedBy: stored.updatedBy,
      updatedAt: stored.updatedAt,
    };
  }

  return {
    async get() {
      return present(await settings.get());
    },

    async update({ model, enabled, updatedBy }) {
      const hasModel = model !== undefined;
      const hasEnabled = enabled !== undefined;
      if (!hasModel && !hasEnabled) fail('Nothing to change');

      const current = await settings.get();
      let nextModel = current.model;
      let nextEnabled = current.enabled;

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

      return present(await settings.save({
        model: nextModel,
        enabled: nextEnabled,
        updatedBy,
      }));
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
  };
}

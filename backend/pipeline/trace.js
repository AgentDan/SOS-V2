const MAX_STRING = 500;
const MAX_FIELD_JSON = 8000;
const MAX_STEPS = 40;
const HIDDEN_KEYS = new Set(['password', 'token', 'secret', 'apikey', 'authorization']);

function cutString(value) {
  if (typeof value !== 'string' || value.length <= MAX_STRING) return value;
  return `${value.slice(0, MAX_STRING)}…`;
}

function hideSecrets(value) {
  if (Array.isArray(value)) return value.map(hideSecrets);
  if (!value || typeof value !== 'object') return value;
  const next = {};
  for (const [key, nested] of Object.entries(value)) {
    if (HIDDEN_KEYS.has(String(key).toLowerCase())) {
      next[key] = '[hidden]';
    } else {
      next[key] = hideSecrets(nested);
    }
  }
  return next;
}

function cutStrings(value) {
  if (Array.isArray(value)) return value.map(cutStrings);
  if (!value || typeof value !== 'object') return cutString(value);
  const next = {};
  for (const [key, nested] of Object.entries(value)) {
    next[key] = cutStrings(nested);
  }
  return next;
}

function jsonCopy(value) {
  if (value === undefined) return null;
  let cloned;
  try {
    cloned = JSON.parse(JSON.stringify(value));
  } catch {
    cloned = String(value);
  }
  const cleaned = hideSecrets(cloned);
  let encoded;
  try {
    encoded = JSON.stringify(cleaned);
  } catch {
    encoded = String(cleaned);
  }
  if (typeof encoded === 'string' && encoded.length > MAX_FIELD_JSON) {
    return { _cut: true, preview: encoded.slice(0, MAX_STRING) };
  }
  return cutStrings(cleaned);
}

export function createTrace({ projectId, userId, turn, lang, packetType, questionId = null }) {
  const started = Date.now();
  const at = new Date(started);
  const steps = [];
  let failed = false;
  const recordedQuestionId = typeof questionId === 'string' && questionId ? questionId : null;

  function addStep(step) {
    if (steps.length >= MAX_STEPS) return;
    const record = {
      id: step.id,
      block: step.block,
      file: step.file,
      ms: step.ms,
      input: jsonCopy(step.input),
      output: jsonCopy(step.output),
    };
    if (step.error) record.error = cutString(String(step.error));
    steps.push(record);
  }

  return {
    addStep,
    markFailed() {
      failed = true;
    },
    toRecord() {
      return {
        projectId,
        userId,
        turn,
        lang,
        packetType,
        questionId: recordedQuestionId,
        at: at.toISOString(),
        ms: Date.now() - started,
        failed,
        steps: steps.slice(),
      };
    },
  };
}

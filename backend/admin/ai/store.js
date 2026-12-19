const DEFAULT_HIGH = 0.8;
const DEFAULT_MEDIUM = 0.5;
const DEFAULT_WAIT = 5;

function unitOr(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback;
}

function waitOr(value) {
  return Number.isInteger(value) && value >= 1 && value <= 30 ? value : DEFAULT_WAIT;
}

function toSettings(doc) {
  if (!doc) {
    return {
      model: '',
      enabled: false,
      highConfidence: DEFAULT_HIGH,
      mediumConfidence: DEFAULT_MEDIUM,
      waitSeconds: DEFAULT_WAIT,
      updatedBy: null,
      updatedAt: null,
    };
  }
  return {
    model: typeof doc.model === 'string' ? doc.model : '',
    enabled: doc.enabled === true,
    highConfidence: unitOr(doc.highConfidence, DEFAULT_HIGH),
    mediumConfidence: unitOr(doc.mediumConfidence, DEFAULT_MEDIUM),
    waitSeconds: waitOr(doc.waitSeconds),
    updatedBy: typeof doc.updatedBy === 'string' ? doc.updatedBy : null,
    updatedAt: typeof doc.updatedAt === 'string' ? doc.updatedAt : null,
  };
}

export function createAiStore(collection) {
  return {
    async get() {
      return toSettings(await collection.findOne({ _id: 'ai' }));
    },

    async save(input) {
      const updatedAt = new Date().toISOString();
      const set = { updatedBy: input.updatedBy, updatedAt };
      if (input.model !== undefined) set.model = input.model;
      if (input.enabled !== undefined) set.enabled = input.enabled === true;
      if (input.highConfidence !== undefined) set.highConfidence = input.highConfidence;
      if (input.mediumConfidence !== undefined) set.mediumConfidence = input.mediumConfidence;
      if (input.waitSeconds !== undefined) set.waitSeconds = input.waitSeconds;
      await collection.updateOne({ _id: 'ai' }, { $set: set }, { upsert: true });
      return toSettings(await collection.findOne({ _id: 'ai' }));
    },
  };
}

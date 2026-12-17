const EMPTY = {
  model: '',
  enabled: false,
  updatedBy: null,
  updatedAt: null,
};

function toSettings(doc) {
  if (!doc) return { ...EMPTY };
  return {
    model: typeof doc.model === 'string' ? doc.model : '',
    enabled: doc.enabled === true,
    updatedBy: typeof doc.updatedBy === 'string' ? doc.updatedBy : null,
    updatedAt: typeof doc.updatedAt === 'string' ? doc.updatedAt : null,
  };
}

export function createAiStore(collection) {
  return {
    async get() {
      return toSettings(await collection.findOne({ _id: 'ai' }));
    },

    async save({ model, enabled, updatedBy }) {
      const updatedAt = new Date().toISOString();
      const next = {
        model,
        enabled: enabled === true,
        updatedBy,
        updatedAt,
      };
      await collection.updateOne({ _id: 'ai' }, { $set: next }, { upsert: true });
      return toSettings({ _id: 'ai', ...next });
    },
  };
}

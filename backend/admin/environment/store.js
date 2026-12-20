import { normalizeLighting, normalizeSurroundings } from './settings.js';

export function publicEnvironment(record) {
  if (!record) return null;
  return {
    originalFileName: record.originalFileName,
    sizeMm: record.sizeMm,
    bytes: record.bytes,
    isDefault: record.isDefault === true,
    uploadedBy: record.uploadedBy,
    updatedAt: record.updatedAt,
    lighting: normalizeLighting(record.lighting),
    surroundings: normalizeSurroundings(record.surroundings),
  };
}

function toEnvironment(doc) {
  if (!doc) return null;
  return {
    projectId: doc.projectId,
    fileHash: doc.fileHash,
    bytes: doc.bytes,
    sizeMm: doc.sizeMm,
    originalFileName: doc.originalFileName,
    isDefault: doc.isDefault === true,
    uploadedBy: doc.uploadedBy,
    updatedAt: doc.updatedAt,
    lighting: doc.lighting || null,
    surroundings: doc.surroundings || null,
  };
}

export function createEnvironmentStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = collection.createIndex({ projectId: 1 }, { unique: true });
    }
    return indexesReady;
  }

  return {
    async get(projectId) {
      await ready();
      return toEnvironment(await collection.findOne({ projectId }));
    },

    async save(input) {
      await ready();
      const current = toEnvironment(await collection.findOne({ projectId: input.projectId }));
      const record = {
        projectId: input.projectId,
        fileHash: input.fileHash,
        bytes: input.bytes,
        sizeMm: input.sizeMm,
        originalFileName: input.originalFileName,
        isDefault: input.isDefault === true,
        uploadedBy: input.uploadedBy,
        updatedAt: input.updatedAt || new Date().toISOString(),
        lighting: normalizeLighting(input.lighting !== undefined ? input.lighting : current?.lighting),
        surroundings: normalizeSurroundings(
          input.surroundings !== undefined ? input.surroundings : current?.surroundings,
        ),
      };
      await collection.updateOne(
        { projectId: record.projectId },
        { $set: record },
        { upsert: true },
      );
      return record;
    },

    async remove(projectId) {
      await ready();
      const existing = toEnvironment(await collection.findOne({ projectId }));
      if (!existing) return null;
      await collection.deleteOne({ projectId });
      return existing;
    },

    async countByHash(hash) {
      await ready();
      return collection.countDocuments({ fileHash: hash });
    },
  };
}

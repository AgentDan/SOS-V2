import { randomUUID } from 'node:crypto';

export function normalizeModelName(name) {
  return String(name).trim().toLowerCase();
}

export function publicModel(model) {
  return {
    id: model.id,
    projectId: model.projectId,
    name: model.name,
    bytes: model.bytes,
    sizeMm: model.sizeMm,
    originalFileName: model.originalFileName,
    uploadedBy: model.uploadedBy,
    createdAt: model.createdAt,
    updatedAt: model.updatedAt,
  };
}

function toModel(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    projectId: doc.projectId,
    name: doc.name,
    nameKey: doc.nameKey,
    fileHash: doc.fileHash,
    bytes: doc.bytes,
    sizeMm: doc.sizeMm,
    originalFileName: doc.originalFileName,
    uploadedBy: doc.uploadedBy,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function takenError() {
  const error = new Error('MODEL_TAKEN');
  error.code = 'MODEL_TAKEN';
  return error;
}

export function createModelsStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = collection.createIndex({ projectId: 1, nameKey: 1 }, { unique: true });
    }
    return indexesReady;
  }

  return {
    async list(projectId) {
      await ready();
      const docs = await collection.find({ projectId }).sort({ name: 1 }).toArray();
      return docs.map(toModel);
    },

    async get(projectId, id) {
      await ready();
      return toModel(await collection.findOne({ projectId, id }));
    },

    async findByName(projectId, name) {
      await ready();
      return toModel(await collection.findOne({ projectId, nameKey: normalizeModelName(name) }));
    },

    async create(input) {
      await ready();
      const now = new Date().toISOString();
      const model = {
        id: randomUUID(),
        projectId: input.projectId,
        name: String(input.name).trim(),
        nameKey: normalizeModelName(input.name),
        fileHash: input.fileHash,
        bytes: input.bytes,
        sizeMm: input.sizeMm,
        originalFileName: input.originalFileName,
        uploadedBy: input.uploadedBy,
        createdAt: now,
        updatedAt: now,
      };
      try {
        await collection.insertOne(model);
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return model;
    },

    async update(projectId, id, patch) {
      await ready();
      const current = toModel(await collection.findOne({ projectId, id }));
      if (!current) return null;
      const next = {
        ...current,
        fileHash: patch.fileHash !== undefined ? patch.fileHash : current.fileHash,
        bytes: patch.bytes !== undefined ? patch.bytes : current.bytes,
        sizeMm: patch.sizeMm !== undefined ? patch.sizeMm : current.sizeMm,
        originalFileName: patch.originalFileName !== undefined ? patch.originalFileName : current.originalFileName,
        updatedAt: new Date().toISOString(),
      };
      if (patch.name !== undefined) {
        next.name = String(patch.name).trim();
        next.nameKey = normalizeModelName(next.name);
      }
      try {
        await collection.updateOne(
          { projectId, id },
          {
            $set: {
              name: next.name,
              nameKey: next.nameKey,
              fileHash: next.fileHash,
              bytes: next.bytes,
              sizeMm: next.sizeMm,
              originalFileName: next.originalFileName,
              updatedAt: next.updatedAt,
            },
          },
        );
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return next;
    },

    async remove(projectId, id) {
      await ready();
      const existing = toModel(await collection.findOne({ projectId, id }));
      if (!existing) return null;
      await collection.deleteOne({ projectId, id });
      return existing;
    },

    async countByHash(hash) {
      await ready();
      return collection.countDocuments({ fileHash: hash });
    },

    async countByProject(projectId) {
      await ready();
      return collection.countDocuments({ projectId });
    },

    async removeProject(projectId) {
      await ready();
      await collection.deleteMany({ projectId });
    },

    async cloneProject(fromId, toId) {
      await ready();
      const docs = await collection.find({ projectId: fromId }).toArray();
      if (!docs.length) return [];
      const copies = docs.map((doc) => {
        const copy = toModel(doc);
        copy.id = randomUUID();
        copy.projectId = toId;
        return copy;
      });
      try {
        await collection.insertMany(copies);
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return copies;
    },
  };
}

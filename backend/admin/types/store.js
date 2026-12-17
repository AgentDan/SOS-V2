import { randomUUID } from 'node:crypto';

export function typeKey(name) {
  return String(name).trim().toLowerCase();
}

function toType(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    projectId: doc.projectId,
    name: doc.name,
    nameKey: doc.nameKey,
    createdBy: doc.createdBy,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function takenError() {
  const error = new Error('TYPE_TAKEN');
  error.code = 'TYPE_TAKEN';
  return error;
}

export function publicType(type) {
  return {
    id: type.id,
    projectId: type.projectId,
    name: type.name,
    createdBy: type.createdBy,
    createdAt: type.createdAt,
  };
}

export function createTypesStore(collection) {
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
      const docs = await collection.find({ projectId }).sort({ nameKey: 1 }).toArray();
      return docs.map(toType);
    },

    async get(projectId, id) {
      await ready();
      return toType(await collection.findOne({ projectId, id }));
    },

    async findByName(projectId, name) {
      await ready();
      return toType(await collection.findOne({ projectId, nameKey: typeKey(name) }));
    },

    async create(input) {
      await ready();
      const now = new Date().toISOString();
      const type = {
        id: randomUUID(),
        projectId: input.projectId,
        name: String(input.name).trim(),
        nameKey: typeKey(input.name),
        createdBy: input.createdBy,
        createdAt: now,
        updatedAt: now,
      };
      try {
        await collection.insertOne(type);
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return type;
    },

    async rename(projectId, id, name) {
      await ready();
      const current = toType(await collection.findOne({ projectId, id }));
      if (!current) return null;
      const nextName = String(name).trim();
      const updatedAt = new Date().toISOString();
      try {
        await collection.updateOne(
          { projectId, id },
          { $set: { name: nextName, nameKey: typeKey(nextName), updatedAt } },
        );
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return { ...current, name: nextName, nameKey: typeKey(nextName), updatedAt };
    },

    async remove(projectId, id) {
      await ready();
      const existing = toType(await collection.findOne({ projectId, id }));
      if (!existing) return null;
      await collection.deleteOne({ projectId, id });
      return existing;
    },

    async countByProject(projectId) {
      await ready();
      return collection.countDocuments({ projectId });
    },

    async removeProject(projectId) {
      await ready();
      await collection.deleteMany({ projectId });
    },
  };
}

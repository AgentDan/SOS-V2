import { randomUUID } from 'node:crypto';

export function normalizeProjectName(name) {
  return String(name).trim().toLowerCase();
}

export function publicProject(project) {
  return {
    id: project.id,
    name: project.name,
    createdAt: project.createdAt || null,
    createdBy: project.createdBy || null,
  };
}

function toProject(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    name: doc.name,
    createdAt: doc.createdAt || null,
    createdBy: doc.createdBy || null,
  };
}

function takenError() {
  const error = new Error('PROJECT_TAKEN');
  error.code = 'PROJECT_TAKEN';
  return error;
}

export function createProjectsStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = collection.createIndex({ nameKey: 1 }, { unique: true });
    }
    return indexesReady;
  }

  return {
    async list() {
      await ready();
      const docs = await collection.find({}).sort({ name: 1 }).toArray();
      return docs.map(toProject);
    },

    async findById(id) {
      await ready();
      return toProject(await collection.findOne({ id }));
    },

    async findByName(name) {
      await ready();
      return toProject(await collection.findOne({ nameKey: normalizeProjectName(name) }));
    },

    async create({ name, createdBy = null }) {
      await ready();
      const project = {
        id: randomUUID(),
        name: String(name).trim(),
        createdAt: new Date().toISOString(),
        createdBy: createdBy || null,
      };
      try {
        await collection.insertOne({ ...project, nameKey: normalizeProjectName(project.name) });
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return project;
    },

    async update(id, patch) {
      await ready();
      const current = toProject(await collection.findOne({ id }));
      if (!current) return null;
      const next = { ...current };
      if (patch.name !== undefined) next.name = String(patch.name).trim();
      try {
        await collection.updateOne(
          { id },
          { $set: { name: next.name, nameKey: normalizeProjectName(next.name) } },
        );
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return next;
    },

    async remove(id) {
      await ready();
      const existing = toProject(await collection.findOne({ id }));
      if (!existing) return null;
      await collection.deleteOne({ id });
      return existing;
    },
  };
}

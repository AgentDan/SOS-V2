import { randomUUID } from 'node:crypto';

function toEntry(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    projectId: doc.projectId,
    at: doc.at,
    kind: doc.kind,
    summary: doc.summary,
  };
}

export function publicEntry(entry) {
  return {
    id: entry.id,
    at: entry.at,
    kind: entry.kind,
    summary: entry.summary,
  };
}

export function createJournalStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = collection.createIndex({ projectId: 1, at: -1 });
    }
    return indexesReady;
  }

  return {
    async add(entry) {
      await ready();
      const record = {
        id: entry.id || randomUUID(),
        projectId: entry.projectId,
        at: entry.at || new Date().toISOString(),
        kind: entry.kind,
        summary: entry.summary,
      };
      await collection.insertOne(record);
      return toEntry(record);
    },

    async list(projectId, { limit = 50, before } = {}) {
      await ready();
      const query = { projectId };
      if (before) query.at = { $lt: before };
      const docs = await collection
        .find(query)
        .sort({ at: -1 })
        .limit(limit + 1)
        .toArray();
      const hasMore = docs.length > limit;
      return {
        entries: docs.slice(0, limit).map(toEntry),
        hasMore,
      };
    },

    async removeProject(projectId) {
      await ready();
      await collection.deleteMany({ projectId });
    },
  };
}

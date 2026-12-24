import { randomUUID } from 'node:crypto';

function toListItem(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    at: doc.at,
    userId: doc.userId,
    turn: doc.turn,
    lang: doc.lang,
    packetType: doc.packetType,
    ms: doc.ms,
    failed: doc.failed === true,
    stepCount: Number.isInteger(doc.stepCount) ? doc.stepCount : (Array.isArray(doc.steps) ? doc.steps.length : 0),
  };
}

function toRecord(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    projectId: doc.projectId,
    userId: doc.userId,
    turn: doc.turn,
    lang: doc.lang,
    packetType: doc.packetType,
    at: doc.at,
    expireAt: doc.expireAt,
    ms: doc.ms,
    failed: doc.failed === true,
    steps: Array.isArray(doc.steps) ? doc.steps : [],
  };
}

export function createTurnsStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = Promise.all([
        collection.createIndex({ projectId: 1, at: -1 }),
        collection.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }),
      ]);
    }
    return indexesReady;
  }

  return {
    async add(record) {
      await ready();
      const steps = Array.isArray(record.steps) ? record.steps : [];
      const stored = {
        id: record.id || randomUUID(),
        projectId: record.projectId,
        userId: record.userId,
        turn: record.turn,
        lang: record.lang,
        packetType: record.packetType,
        at: record.at || new Date().toISOString(),
        expireAt: record.expireAt instanceof Date ? record.expireAt : new Date(record.expireAt || Date.now()),
        ms: record.ms,
        failed: record.failed === true,
        stepCount: steps.length,
        steps,
      };
      await collection.insertOne(stored);
      return toRecord(stored);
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
        turns: docs.slice(0, limit).map(toListItem),
        hasMore,
      };
    },

    async get(projectId, turnId) {
      await ready();
      return toRecord(await collection.findOne({ projectId, id: turnId }));
    },

    async removeProject(projectId) {
      await ready();
      await collection.deleteMany({ projectId });
    },
  };
}

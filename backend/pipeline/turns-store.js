import { randomUUID } from 'node:crypto';

function isCutField(value) {
  return Boolean(value) && typeof value === 'object' && value._cut === true;
}

function asObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || isCutField(value)) return null;
  return value;
}

function stepById(steps, id) {
  return steps.find((step) => step?.id === id) || null;
}

export function turnSummary(doc) {
  const steps = Array.isArray(doc?.steps) ? doc.steps : [];
  if (!steps.length) return null;

  const entry = stepById(steps, 'CL-1') || steps[0];
  const input = asObject(entry?.input);
  const payload = asObject(input?.payload) || {};
  const packetType = doc?.packetType || input?.type || '';

  let questionId = typeof doc?.questionId === 'string' && doc.questionId ? doc.questionId : null;
  if (!questionId && typeof payload.questionId === 'string' && payload.questionId) {
    questionId = payload.questionId;
  }
  let answerId = typeof payload.value === 'string' && payload.value ? payload.value : null;
  const text = typeof payload.text === 'string' ? payload.text : null;

  const dm1 = stepById(steps, 'DM-1');
  const dm1Out = asObject(dm1?.output);
  if (!answerId && typeof dm1Out?.answerId === 'string' && dm1Out.answerId) {
    answerId = dm1Out.answerId;
  }

  const remembered = asObject(asObject(stepById(steps, 'DM-2')?.output)?.remembered);
  if (!questionId && typeof remembered?.questionId === 'string' && remembered.questionId) {
    questionId = remembered.questionId;
  }
  if (!answerId && typeof remembered?.answerId === 'string' && remembered.answerId) {
    answerId = remembered.answerId;
  }

  const matches = asObject(stepById(steps, 'AI-1')?.output)?.matches;
  if (!answerId && Array.isArray(matches) && matches.length === 1 && typeof matches[0] === 'string') {
    answerId = matches[0];
  }

  let understood = null;
  if (packetType === 'text') {
    understood = Boolean(dm1 && !dm1.error && typeof dm1Out?.answerId === 'string' && dm1Out.answerId);
  } else if (packetType === 'answer') {
    if (dm1Out?.answerId || answerId) understood = true;
    else if (dm1) understood = false;
  }

  return { questionId, answerId, text, understood };
}

function toListItem(doc) {
  if (!doc) return null;
  const item = {
    id: doc.id,
    at: doc.at,
    userId: doc.userId,
    turn: doc.turn,
    lang: doc.lang,
    packetType: doc.packetType,
    ms: doc.ms,
    failed: doc.failed === true,
    undone: doc.undone === true,
    stepCount: Number.isInteger(doc.stepCount) ? doc.stepCount : (Array.isArray(doc.steps) ? doc.steps.length : 0),
  };
  const summary = turnSummary(doc);
  if (summary) item.summary = summary;
  return item;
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
    questionId: typeof doc.questionId === 'string' && doc.questionId ? doc.questionId : null,
    at: doc.at,
    ms: doc.ms,
    failed: doc.failed === true,
    undone: doc.undone === true,
    steps: Array.isArray(doc.steps) ? doc.steps : [],
  };
}

export function createTurnsStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = (async () => {
        await collection.createIndex({ projectId: 1, at: -1 });
        try {
          await collection.dropIndex('expireAt_1');
        } catch (err) {
          if (err?.code !== 26 && err?.code !== 27) throw err;
        }
      })();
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
        questionId: typeof record.questionId === 'string' && record.questionId ? record.questionId : null,
        at: record.at || new Date().toISOString(),
        ms: record.ms,
        failed: record.failed === true,
        undone: record.undone === true,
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

    async listForUser(projectId, userId) {
      await ready();
      const docs = await collection
        .find({ projectId, userId })
        .sort({ at: -1 })
        .toArray();
      return docs.map((doc) => ({
        ...toListItem(doc),
        questionId: typeof doc.questionId === 'string' && doc.questionId ? doc.questionId : null,
      }));
    },

    async markUndoneFrom(projectId, userId, fromAt) {
      await ready();
      if (!projectId || !userId || !fromAt) return 0;
      const result = await collection.updateMany(
        { projectId, userId, at: { $gte: fromAt } },
        { $set: { undone: true } },
      );
      return result.modifiedCount;
    },

    async removeProject(projectId) {
      await ready();
      await collection.deleteMany({ projectId });
    },
  };
}

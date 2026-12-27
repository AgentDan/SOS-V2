import { randomUUID } from 'node:crypto';

export const ABANDONED_AFTER_MINUTES = 30;
export const MAX_TURNS = 1000;
export const ABANDONED_AFTER_MS = ABANDONED_AFTER_MINUTES * 60 * 1000;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function toConversation(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    projectId: doc.projectId,
    userId: doc.userId,
    login: doc.login,
    startedAt: doc.startedAt,
    lastAt: doc.lastAt,
    endedAt: doc.endedAt ?? null,
    status: doc.status,
    lang: doc.lang,
    turns: Array.isArray(doc.turns) ? clone(doc.turns) : [],
  };
}

export function displayStatus(conversation, nowMs = Date.now()) {
  if (!conversation) return null;
  if (conversation.status !== 'active') return conversation.status;
  const last = Date.parse(conversation.lastAt);
  if (Number.isFinite(last) && nowMs - last > ABANDONED_AFTER_MS) return 'abandoned';
  return 'active';
}

export function listItem(conversation, nowMs = Date.now()) {
  const turns = Array.isArray(conversation?.turns) ? conversation.turns : [];
  const last = turns[turns.length - 1] || null;
  return {
    id: conversation.id,
    startedAt: conversation.startedAt,
    lastAt: conversation.lastAt,
    login: conversation.login,
    lang: conversation.lang,
    status: displayStatus(conversation, nowMs),
    reachedQuestionId: last?.questionId || null,
    answered: turns.filter((turn) => turn.understood === true).length,
    notUnderstood: turns.filter((turn) => turn.understood === false).length,
  };
}

export function publicConversation(conversation, nowMs = Date.now()) {
  if (!conversation) return null;
  return {
    id: conversation.id,
    userId: conversation.userId,
    login: conversation.login,
    startedAt: conversation.startedAt,
    lastAt: conversation.lastAt,
    endedAt: conversation.endedAt ?? null,
    status: displayStatus(conversation, nowMs),
    lang: conversation.lang,
    turns: Array.isArray(conversation.turns) ? clone(conversation.turns) : [],
  };
}

function emptyTurn({ n, at, lang, questionId, reply, question }) {
  return {
    n,
    at,
    lang,
    questionId,
    reply,
    question,
    input: null,
    text: null,
    understood: null,
    answerId: null,
    answerLabel: null,
    productId: null,
    answeredAt: null,
  };
}

export function createJournalStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = Promise.all([
        collection.createIndex({ projectId: 1, startedAt: -1 }),
        collection.createIndex(
          { projectId: 1, userId: 1 },
          { unique: true, partialFilterExpression: { status: 'active' } },
        ),
      ]);
    }
    return indexesReady;
  }

  async function save(conversation) {
    await collection.replaceOne({ id: conversation.id }, conversation, { upsert: false });
    return toConversation(conversation);
  }

  return {
    async findActive(projectId, userId) {
      await ready();
      return toConversation(await collection.findOne({ projectId, userId, status: 'active' }));
    },

    async insert(conversation) {
      await ready();
      const record = {
        id: conversation.id || randomUUID(),
        projectId: conversation.projectId,
        userId: conversation.userId,
        login: conversation.login,
        startedAt: conversation.startedAt,
        lastAt: conversation.lastAt,
        endedAt: conversation.endedAt ?? null,
        status: conversation.status || 'active',
        lang: conversation.lang,
        turns: Array.isArray(conversation.turns) ? conversation.turns : [],
      };
      await collection.insertOne(record);
      return toConversation(record);
    },

    async replace(conversation) {
      await ready();
      return save(conversation);
    },

    async list(projectId, { limit = 50, before } = {}) {
      await ready();
      const query = { projectId };
      if (before) query.startedAt = { $lt: before };
      const docs = await collection
        .find(query)
        .sort({ startedAt: -1 })
        .limit(limit + 1)
        .toArray();
      const hasMore = docs.length > limit;
      return {
        conversations: docs.slice(0, limit).map(toConversation),
        hasMore,
      };
    },

    async get(projectId, conversationId) {
      await ready();
      return toConversation(await collection.findOne({ projectId, id: conversationId }));
    },

    async summary(projectId, nowMs = Date.now()) {
      await ready();
      const cutoff = new Date(nowMs - ABANDONED_AFTER_MS).toISOString();
      const displayStage = {
        $addFields: {
          displayStatus: {
            $cond: [
              { $ne: ['$status', 'active'] },
              '$status',
              {
                $cond: [
                  { $lt: ['$lastAt', cutoff] },
                  'abandoned',
                  'active',
                ],
              },
            ],
          },
          reachedQuestionId: {
            $let: {
              vars: { last: { $arrayElemAt: ['$turns', -1] } },
              in: '$$last.questionId',
            },
          },
        },
      };

      const [counts] = await collection.aggregate([
        { $match: { projectId } },
        displayStage,
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            finished: { $sum: { $cond: [{ $eq: ['$displayStatus', 'finished'] }, 1, 0] } },
            restarted: { $sum: { $cond: [{ $eq: ['$displayStatus', 'restarted'] }, 1, 0] } },
            abandoned: { $sum: { $cond: [{ $eq: ['$displayStatus', 'abandoned'] }, 1, 0] } },
            active: { $sum: { $cond: [{ $eq: ['$displayStatus', 'active'] }, 1, 0] } },
          },
        },
      ]).toArray();

      const stoppedAt = await collection.aggregate([
        { $match: { projectId } },
        displayStage,
        { $match: { displayStatus: { $in: ['abandoned', 'restarted'] } } },
        { $group: { _id: '$reachedQuestionId', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $project: { _id: 0, questionId: '$_id', count: 1 } },
      ]).toArray();

      const notUnderstood = await collection.aggregate([
        { $match: { projectId } },
        { $unwind: '$turns' },
        { $match: { 'turns.understood': false } },
        {
          $group: {
            _id: {
              questionId: '$turns.questionId',
              key: {
                $toLower: {
                  $trim: { input: { $ifNull: ['$turns.text', ''] } },
                },
              },
            },
            text: { $first: '$turns.text' },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1, '_id.questionId': 1, text: 1 } },
        { $limit: 100 },
        {
          $project: {
            _id: 0,
            questionId: '$_id.questionId',
            text: 1,
            count: 1,
          },
        },
      ]).toArray();

      const answers = await collection.aggregate([
        { $match: { projectId } },
        { $unwind: '$turns' },
        { $match: { 'turns.understood': true } },
        {
          $group: {
            _id: {
              questionId: '$turns.questionId',
              answerId: '$turns.answerId',
            },
            answerLabel: { $first: '$turns.answerLabel' },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1, '_id.questionId': 1, '_id.answerId': 1 } },
        {
          $project: {
            _id: 0,
            questionId: '$_id.questionId',
            answerId: '$_id.answerId',
            answerLabel: 1,
            count: 1,
          },
        },
      ]).toArray();

      return {
        total: counts?.total || 0,
        finished: counts?.finished || 0,
        restarted: counts?.restarted || 0,
        abandoned: counts?.abandoned || 0,
        active: counts?.active || 0,
        stoppedAt,
        notUnderstood,
        answers,
      };
    },

    async removeProject(projectId) {
      await ready();
      await collection.deleteMany({ projectId });
    },
  };
}

export { emptyTurn };

function toAnswer(answer) {
  return {
    questionId: answer.questionId,
    answerId: answer.answerId,
    label: answer.label,
    at: answer.at,
    productId: answer.productId || null,
  };
}

function toProfile(doc) {
  if (!doc) return null;
  return {
    userId: doc.userId,
    projectId: doc.projectId,
    currentQuestionId: doc.currentQuestionId || null,
    answers: Array.isArray(doc.answers) ? doc.answers.map(toAnswer) : [],
    done: doc.done === true,
    createdAt: doc.createdAt || null,
    updatedAt: doc.updatedAt || null,
  };
}

export function createProfilesStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = collection.createIndex({ userId: 1, projectId: 1 }, { unique: true });
    }
    return indexesReady;
  }

  return {
    async get(userId, projectId) {
      await ready();
      return toProfile(await collection.findOne({ userId, projectId }));
    },

    async save(profile) {
      await ready();
      const now = new Date().toISOString();
      const doc = {
        userId: profile.userId,
        projectId: profile.projectId,
        currentQuestionId: profile.currentQuestionId || null,
        answers: Array.isArray(profile.answers) ? profile.answers.map(toAnswer) : [],
        done: profile.done === true,
        createdAt: profile.createdAt || now,
        updatedAt: now,
      };
      await collection.updateOne(
        { userId: doc.userId, projectId: doc.projectId },
        { $set: doc },
        { upsert: true },
      );
      return toProfile(doc);
    },

    async reset(userId, projectId) {
      await ready();
      await collection.deleteOne({ userId, projectId });
    },
  };
}

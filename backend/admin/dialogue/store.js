import { asTexts } from '../../i18n/texts.js';
import { publicNeeds } from '../../blocks/dm-2-remember/index.js';

function toQuestion(doc) {
  if (!doc) return null;
  return {
    projectId: doc.projectId,
    id: doc.id,
    position: doc.position,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    text: asTexts(doc.text),
    hint: asTexts(doc.hint),
    why: asTexts(doc.why),
    phase: doc.phase,
    importance: doc.importance,
    answerForm: doc.answerForm,
    freeText: doc.freeText,
    helpButton: doc.helpButton,
    answers: Array.isArray(doc.answers) ? doc.answers.map((answer) => ({
      id: answer.id,
      label: asTexts(answer.label),
      synonyms: asTexts(answer.synonyms),
      does: answer.does,
      productId: answer.productId || '',
      next: answer.next,
      needs: publicNeeds(answer.needs),
    })) : [],
    rejectNext: doc.rejectNext,
  };
}

function takenError() {
  const error = new Error('QUESTION_TAKEN');
  error.code = 'QUESTION_TAKEN';
  return error;
}

export function publicQuestion(question) {
  return toQuestion(question);
}

export function createDialogueStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = collection.createIndex({ projectId: 1, id: 1 }, { unique: true });
    }
    return indexesReady;
  }

  return {
    async list(projectId) {
      await ready();
      const docs = await collection.find({ projectId }).sort({ position: 1, id: 1 }).toArray();
      return docs.map(toQuestion);
    },

    async get(projectId, id) {
      await ready();
      return toQuestion(await collection.findOne({ projectId, id }));
    },

    async countByProject(projectId) {
      await ready();
      return collection.countDocuments({ projectId });
    },

    async maxPosition(projectId) {
      await ready();
      const last = await collection.find({ projectId }).sort({ position: -1 }).limit(1).toArray();
      return last[0]?.position || 0;
    },

    async create(input) {
      await ready();
      const now = new Date().toISOString();
      const question = {
        projectId: input.projectId,
        id: input.id,
        position: input.position,
        createdAt: now,
        updatedAt: now,
        text: input.text,
        hint: input.hint,
        why: input.why,
        phase: input.phase,
        importance: input.importance,
        answerForm: input.answerForm,
        freeText: input.freeText,
        helpButton: input.helpButton,
        answers: input.answers,
        rejectNext: input.rejectNext,
      };
      try {
        await collection.insertOne(question);
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return toQuestion(question);
    },

    async replace(projectId, id, input) {
      await ready();
      const current = toQuestion(await collection.findOne({ projectId, id }));
      if (!current) return null;
      const updatedAt = new Date().toISOString();
      const next = {
        ...current,
        text: input.text,
        hint: input.hint,
        why: input.why,
        phase: input.phase,
        importance: input.importance,
        answerForm: input.answerForm,
        freeText: input.freeText,
        helpButton: input.helpButton,
        answers: input.answers,
        rejectNext: input.rejectNext,
        updatedAt,
      };
      await collection.updateOne(
        { projectId, id },
        {
          $set: {
            text: next.text,
            hint: next.hint,
            why: next.why,
            phase: next.phase,
            importance: next.importance,
            answerForm: next.answerForm,
            freeText: next.freeText,
            helpButton: next.helpButton,
            answers: next.answers,
            rejectNext: next.rejectNext,
            updatedAt,
          },
        },
      );
      return next;
    },

    async remove(projectId, id) {
      await ready();
      const existing = toQuestion(await collection.findOne({ projectId, id }));
      if (!existing) return null;
      await collection.deleteOne({ projectId, id });
      return existing;
    },

    async removeProject(projectId) {
      await ready();
      await collection.deleteMany({ projectId });
    },
  };
}

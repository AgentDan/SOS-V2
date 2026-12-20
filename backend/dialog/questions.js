import { asTexts } from '../i18n/texts.js';

function toQuestion(doc) {
  if (!doc) return null;
  return {
    projectId: doc.projectId,
    id: doc.id,
    position: doc.position,
    text: asTexts(doc.text),
    hint: asTexts(doc.hint),
    answerForm: doc.answerForm,
    answers: Array.isArray(doc.answers) ? doc.answers.map((answer) => ({
      id: answer.id,
      label: asTexts(answer.label),
      synonyms: asTexts(answer.synonyms),
      does: answer.does,
      productId: answer.productId || '',
      next: answer.next,
    })) : [],
  };
}

export function createQuestionsReader(collection) {
  return {
    async list(projectId) {
      const docs = await collection.find({ projectId }).sort({ position: 1, id: 1 }).toArray();
      return docs.map(toQuestion);
    },
  };
}

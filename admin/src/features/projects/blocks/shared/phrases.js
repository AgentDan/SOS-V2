import { isCutField } from '../../model/turns.js';
import { pultPick, questionById, turnQuestionId } from '../../model/pult.js';

export function asObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || isCutField(value)) return null;
  return value;
}

export function quoted(text) {
  return `«${text}»`;
}

export function answerLabelById(questions, questionId, answerId) {
  if (!answerId) return '';
  const question = questionById(questions, questionId);
  const fromQuestion = (question?.answers || []).find((item) => item.id === answerId);
  if (fromQuestion) return pultPick(fromQuestion.label) || '';
  for (const item of questions || []) {
    const found = (item.answers || []).find((answer) => answer.id === answerId);
    if (found) return pultPick(found.label) || '';
  }
  return '';
}

export function questionTextById(questions, questionId) {
  const question = questionById(questions, questionId);
  if (!question) return '';
  return pultPick(question.text) || '';
}

export function blockName(step) {
  if (typeof step?.block === 'string' && step.block.trim()) return step.block;
  if (typeof step?.id === 'string' && step.id) return step.id;
  return '';
}

export { turnQuestionId };

import { answerLabelById, asObject, quoted, turnQuestionId } from '../shared/phrases.js';

export const code = 'DM-1';
export const title = 'Receive · Understand';
export const shortTitle = 'Receive';
export const description = 'Это приёмщик: проверяет, что ответ относится к тому вопросу, который сейчас задан.';
export const inCode = true;
export const settings = '—';
export const settingsLinks = [];
export const diagramCaption = 'принять ответ';
export const boardCaption = 'ответ';

export function phrase(step, questions, turn) {
  const output = asObject(step.output);
  const answerId = typeof output?.answerId === 'string' ? output.answerId : '';
  if (!answerId) return '';
  const label = answerLabelById(questions, turnQuestionId(turn), answerId);
  if (!label) return '';
  return `Ответ понят: ${quoted(label)}`;
}

export function diagramTurnCaption(step, questions, turn) {
  const output = asObject(step?.output);
  const answerId = typeof output?.answerId === 'string' ? output.answerId : '';
  if (!answerId) return diagramCaption;
  const label = answerLabelById(questions, turnQuestionId(turn), answerId) || answerId;
  return `принял ${quoted(label)}`;
}

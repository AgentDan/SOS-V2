import { answerLabelById, asObject, quoted, turnQuestionId } from '../shared/phrases.js';

export const code = 'DM-1';
export const title = 'Receive · Understand';
export const description = 'Это приёмщик: проверяет, что ответ относится к тому вопросу, который сейчас задан.';
export const inCode = true;
export const settings = '—';
export const settingsLinks = [];

export function phrase(step, questions, turn) {
  const output = asObject(step.output);
  const answerId = typeof output?.answerId === 'string' ? output.answerId : '';
  if (!answerId) return '';
  const label = answerLabelById(questions, turnQuestionId(turn), answerId);
  if (!label) return '';
  return `Ответ понят: ${quoted(label)}`;
}

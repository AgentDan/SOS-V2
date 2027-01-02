import { asObject, questionTextById, quoted } from '../shared/phrases.js';

export const code = 'DM-5';
export const title = 'Next step';
export const shortTitle = 'Next step';
export const description = 'Это очередь вопросов: выбирает ровно один следующий.';
export const inCode = true;
export const settings = 'вкладка Dialogue';
export const settingsLinks = [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue' }];
export const diagramCaption = 'выбрать вопрос';
export const boardCaption = 'вопрос';

export function phrase(step, questions) {
  const output = asObject(step.output);
  if (!output) return '';
  if (output.done === true) return 'Вопросы закончились';
  const questionId = typeof output.currentQuestionId === 'string' ? output.currentQuestionId : '';
  if (!questionId) return '';
  const text = questionTextById(questions, questionId);
  if (!text) return '';
  return `Следующий вопрос: ${quoted(text)}`;
}

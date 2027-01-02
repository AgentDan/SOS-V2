import { answerLabelById, asObject, quoted, turnQuestionId } from '../shared/phrases.js';

export const code = 'AI-1';
export const title = 'AI layer 1 (code)';
export const shortTitle = 'Dictionary';
export const description = 'Это словарик. Если фраза клиента есть в списке готовых слов, дорогой ИИ не нужен.';
export const inCode = true;
export const settings = 'вкладка Dialogue (синонимы ответов)';
export const settingsLinks = [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue (синонимы ответов)' }];
export const diagramCaption = 'искать слово';
export const boardCaption = 'словарь';

export function phrase(step, questions, turn) {
  const output = asObject(step.output);
  if (!output || !Array.isArray(output.matches)) return '';
  if (output.matches.length !== 1) return 'совпадения нет';
  const label = answerLabelById(questions, turnQuestionId(turn), output.matches[0]);
  if (!label) return '';
  return `Фраза совпала с вариантом ${quoted(label)}`;
}

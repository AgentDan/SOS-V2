import { asObject } from '../shared/phrases.js';

export const code = 'DM-6';
export const title = 'Response';
export const shortTitle = 'Response';
export const description = 'Это голос системы: превращает решение в слова на экране клиента.';
export const inCode = true;
export const settings = 'вкладка Dialogue';
export const settingsLinks = [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue' }];
export const diagramCaption = 'ответить клиенту';
export const boardCaption = 'ответ клиенту';

export function phrase(step) {
  const output = asObject(step.output);
  if (!output) return '';
  if (output.done === true) return 'Клиенту отправлено сообщение о конце';
  if (output.question && typeof output.question === 'object') return 'Клиенту отправлен вопрос';
  return '';
}

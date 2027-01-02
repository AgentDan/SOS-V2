import { asObject } from '../shared/phrases.js';

export const code = 'DM-2';
export const title = 'Remember';
export const shortTitle = 'Remember';
export const description = 'Это блокнот продавца: ответ клиента записывается как потребность, например «стол не уже 140 см».';
export const inCode = true;
export const settings = 'вкладка Dialogue';
export const settingsLinks = [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue' }];
export const diagramCaption = 'записать ответ';
export const boardCaption = 'запись';

export function phrase(step) {
  const remembered = asObject(asObject(step.output)?.remembered);
  if (!remembered?.answerId) return '';
  return 'Записан ответ клиента';
}

export { NeedRows } from './NeedRows.jsx';
export {
  copyNeeds,
  formatNeedLine,
  needErrors,
  needsForSave,
} from './needs.js';

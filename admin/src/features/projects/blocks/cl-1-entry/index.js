import { answerLabelById, asObject, quoted, turnQuestionId } from '../shared/phrases.js';

export const code = 'CL-1';
export const title = 'Entry';
export const shortTitle = 'Client';
export const description = 'Это дверь. Всё от клиента входит только через неё: блок смотрит, что принесли, и отправляет в нужную комнату.';
export const inCode = true;
export const settings = '—';
export const settingsLinks = [];
export const diagramCaption = 'принять сообщение';
export const boardCaption = 'клиент';

export function phrase(step, questions, turn) {
  const input = asObject(step.input);
  const type = input?.type || turn?.packetType || '';
  const payload = asObject(input?.payload) || {};
  if (type === 'open') return 'Клиент открыл чат';
  if (type === 'text') {
    if (typeof payload.text !== 'string' || !payload.text) return '';
    return `Клиент написал ${quoted(payload.text)}`;
  }
  if (type === 'answer') {
    const questionId = payload.questionId || turnQuestionId(turn);
    const answerId = payload.value;
    const label = answerLabelById(questions, questionId, answerId);
    if (!label) return '';
    return `Клиент нажал кнопку ${quoted(label)}`;
  }
  return '';
}

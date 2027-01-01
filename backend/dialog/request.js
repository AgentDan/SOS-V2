import { DialogFault } from './service.js';

export const BAD_BODY = { error: 'Некорректный запрос' };
export const UNEXPECTED = { error: 'Не удалось выполнить запрос' };

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function readAnswerBody(body) {
  if (!isPlainObject(body) || typeof body.type !== 'string') return null;
  if (body.type === 'form') {
    if (typeof body.questionId !== 'string') return null;
    if (typeof body.form !== 'string') return null;
    if (typeof body.value !== 'string') return null;
    return {
      type: 'form',
      questionId: body.questionId,
      form: body.form,
      value: body.value,
    };
  }
  if (body.type === 'text') {
    if (typeof body.text !== 'string') return null;
    return { type: 'text', text: body.text };
  }
  return null;
}

export async function sendTurn(res, work) {
  try {
    const state = await work();
    res.json(state);
  } catch (err) {
    if (err instanceof DialogFault) {
      res.status(err.status).json(err.payload);
      return;
    }
    res.status(500).json(UNEXPECTED);
  }
}

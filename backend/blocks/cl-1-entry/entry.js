import { DialogFault } from '../shared/fault.js';
import { turnFor } from '../shared/turn.js';

const UNSUPPORTED_FORMS = new Set(['slider', 'number']);
const CHOICE_FORMS = new Set(['buttons', 'catalog']);

function fail(status, payload) {
  throw new DialogFault(status, payload);
}

export function entryStep(packet, ctx) {
  if (packet.type !== 'answer') return packet;

  const state = turnFor(ctx.current, ctx.lang);
  const body = ctx.body || {};
  if (body.questionId !== ctx.profile.currentQuestionId) {
    fail(409, state);
  }
  if (UNSUPPORTED_FORMS.has(ctx.current.answerForm) || !CHOICE_FORMS.has(ctx.current.answerForm)) {
    fail(400, { error: 'Эта форма ответа пока не поддерживается' });
  }
  const chosen = (ctx.current.answers || []).find((item) => item.id === body.value);
  if (!chosen) {
    fail(400, { error: 'Неизвестный ответ' });
  }
  return packet;
}

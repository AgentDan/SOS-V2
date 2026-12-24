import { localizeQuestion } from '../dialog/langs.js';
import { findQuestion } from '../director/next-question.js';

const UNSUPPORTED_FORMS = new Set(['slider', 'number']);

export const DONE_STATE = { reply: '', question: null, done: true };
export const EMPTY_STATE = { reply: '', question: null, done: false };

function replyFor(question) {
  const hint = typeof question.hint === 'string' ? question.hint : '';
  return hint ? hint : (typeof question.text === 'string' ? question.text : '');
}

export function toClientQuestion(question) {
  const form = question.answerForm;
  const hideOptions = UNSUPPORTED_FORMS.has(form);
  return {
    id: question.id,
    form,
    text: typeof question.text === 'string' ? question.text : '',
    options: hideOptions
      ? []
      : (question.answers || []).map((answer) => ({
        id: answer.id,
        label: answer.label,
      })),
  };
}

export function turnFor(question, lang) {
  const localized = localizeQuestion(question, lang);
  return {
    reply: replyFor(localized),
    question: toClientQuestion(localized),
    done: false,
  };
}

export function compose(packet, ctx) {
  let state;
  if (ctx.outcome === 'done') {
    state = { ...DONE_STATE };
  } else if (ctx.outcome === 'empty') {
    state = { ...EMPTY_STATE };
  } else if (ctx.outcome === 'question' && ctx.current) {
    state = turnFor(ctx.current, ctx.lang);
  } else if (ctx.profile?.done) {
    state = { ...DONE_STATE };
  } else {
    const current = ctx.current || findQuestion(ctx.list || [], ctx.profile?.currentQuestionId);
    state = current ? turnFor(current, ctx.lang) : { ...EMPTY_STATE };
  }

  const scene = ctx.scene || packet.scene || { items: [] };
  ctx.clientState = { ...state, scene };
  return {
    ...packet,
    reply: state.reply,
    question: state.question,
    done: state.done,
    scene,
  };
}

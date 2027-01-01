import { findQuestion } from '../shared/questions.js';
import { DONE_STATE, turnFor } from '../shared/turn.js';

export const EMPTY_STATE = { reply: '', question: null, done: false };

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

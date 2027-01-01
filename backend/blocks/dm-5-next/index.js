import { nextQuestion } from './next-question.js';

export const code = 'DM-5';
export const title = 'Next step';
export const file = 'backend/blocks/dm-5-next/index.js';
export function when(_packet, ctx) {
  return ctx.unresolved !== true;
}
export const run = nextQuestion;

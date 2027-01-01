import { compose } from './compose.js';

export const code = 'DM-6';
export const title = 'Response';
export const file = 'backend/blocks/dm-6-response/index.js';
export function when(_packet, ctx) {
  return ctx.unresolved !== true;
}
export const run = compose;

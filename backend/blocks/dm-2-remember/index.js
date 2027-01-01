import { remember } from './remember.js';

function continueTurn(packet, ctx) {
  return ctx.unresolved !== true && packet.type !== 'open';
}

export const code = 'DM-2';
export const title = 'Remember';
export const file = 'backend/blocks/dm-2-remember/index.js';
export const when = continueTurn;
export const run = remember;

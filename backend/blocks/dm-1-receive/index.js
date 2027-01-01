import { receive } from './receive.js';

function continueTurn(packet, ctx) {
  return ctx.unresolved !== true && packet.type !== 'open';
}

export const code = 'DM-1';
export const title = 'Receive · Understand';
export const file = 'backend/blocks/dm-1-receive/index.js';
export const when = continueTurn;
export const run = receive;

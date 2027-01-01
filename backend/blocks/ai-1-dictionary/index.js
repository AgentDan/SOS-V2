import { matchSynonyms } from './synonyms.js';

export const code = 'AI-1';
export const title = 'AI layer 1 (code)';
export const file = 'backend/blocks/ai-1-dictionary/index.js';
export function when(packet) {
  return packet.type === 'text';
}
export const run = matchSynonyms;

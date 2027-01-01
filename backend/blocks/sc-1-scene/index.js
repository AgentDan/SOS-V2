import { assembleScene, sceneStep } from './build-scene.js';

export { assembleScene };

export const code = 'SC-1';
export const title = 'Scene';
export const file = 'backend/blocks/sc-1-scene/index.js';
export function when(_packet, ctx) {
  return ctx.unresolved !== true;
}
export const run = sceneStep;

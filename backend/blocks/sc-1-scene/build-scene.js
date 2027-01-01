import { assembleScene } from '../shared/scene.js';

export { buildScene } from '../shared/scene.js';

export async function sceneStep(packet, ctx) {
  const scene = await assembleScene({
    answers: ctx.profile?.answers,
    projectId: ctx.projectId,
    lang: ctx.lang,
    findProduct: ctx.findProduct,
  });
  ctx.scene = scene;
  return {
    ...packet,
    scene,
  };
}

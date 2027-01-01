import { pick } from '../../i18n/texts.js';

async function productIdFor(projectId, answer, findProduct) {
  if (answer.does !== 'model') return null;
  const chosenId = typeof answer.productId === 'string' ? answer.productId : '';
  if (!chosenId || typeof findProduct !== 'function') return null;
  const product = await findProduct(projectId, chosenId);
  if (!product || !product.modelId) return null;
  return chosenId;
}

export async function remember(packet, ctx) {
  const answer = ctx.chosen;
  const current = ctx.current;
  const recorded = {
    questionId: current.id,
    answerId: answer.id,
    label: pick(answer.label, ctx.lang),
    at: new Date().toISOString(),
    productId: await productIdFor(ctx.projectId, answer, ctx.findProduct),
  };
  ctx.profile = {
    ...ctx.profile,
    answers: [...(ctx.profile.answers || []), recorded],
  };
  return {
    ...packet,
    remembered: {
      questionId: recorded.questionId,
      answerId: recorded.answerId,
    },
  };
}

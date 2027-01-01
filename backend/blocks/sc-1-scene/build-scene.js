import { pick } from '../../i18n/texts.js';

function questionKey(answer) {
  return typeof answer?.questionId === 'string' && answer.questionId ? answer.questionId : '';
}

function chosenProductId(answer) {
  return typeof answer?.productId === 'string' && answer.productId ? answer.productId : '';
}

export function buildScene(answers) {
  const list = Array.isArray(answers) ? answers : [];
  const firstIndex = new Map();
  const latest = new Map();

  list.forEach((answer, index) => {
    const questionId = questionKey(answer);
    if (!questionId) return;
    if (!firstIndex.has(questionId)) firstIndex.set(questionId, index);
    const productId = chosenProductId(answer);
    if (!productId) return;
    latest.set(questionId, productId);
  });

  return [...latest.keys()]
    .sort((left, right) => firstIndex.get(left) - firstIndex.get(right))
    .map((questionId) => ({ key: questionId, productId: latest.get(questionId) }));
}

export async function assembleScene({ answers, projectId, lang, findProduct }) {
  const built = buildScene(answers);
  const items = [];
  for (const item of built) {
    if (typeof findProduct !== 'function') continue;
    const product = await findProduct(projectId, item.productId);
    if (!product || !product.modelId) continue;
    items.push({
      key: item.key,
      productId: item.productId,
      sku: product.sku,
      name: pick(product.name, lang),
    });
  }
  return { items };
}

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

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

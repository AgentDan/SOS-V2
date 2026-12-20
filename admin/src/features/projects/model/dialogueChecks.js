import { asTexts, LANGS, missing } from '../../../shared/lang.js';

function outgoing(question) {
  const next = [];
  for (const answer of question.answers || []) {
    if (answer.next) next.push(answer.next);
  }
  if (question.rejectNext) next.push(question.rejectNext);
  return next;
}

function walk(startId, questions, { stopAtEnd = false } = {}) {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const seen = new Set();
  const queue = [startId];
  let reachedEnd = false;
  while (queue.length) {
    const current = queue.shift();
    if (current === 'END') {
      reachedEnd = true;
      if (stopAtEnd) return { seen, reachedEnd };
      continue;
    }
    if (!current || seen.has(current)) continue;
    seen.add(current);
    const question = byId.get(current);
    if (!question) continue;
    for (const next of outgoing(question)) queue.push(next);
  }
  return { seen, reachedEnd };
}

export function firstQuestion(questions) {
  if (!questions.length) return null;
  return [...questions].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))[0];
}

function modelsCheck(question, products) {
  const modelAnswers = (question.answers || []).filter((answer) => answer.does === 'model');
  if (!modelAnswers.length) return null;
  if (!Array.isArray(products)) return null;
  const byId = new Map(products.map((product) => [product.id, product]));
  const ok = modelAnswers.every((answer) => {
    const product = byId.get(answer.productId);
    return Boolean(product?.modelId);
  });
  return {
    id: 'models',
    label: 'Chosen products exist and have a 3D model',
    status: ok ? 'ok' : 'warning',
  };
}

function textsCheck(question) {
  const gaps = [];
  const add = (prefix, value, required) => {
    const map = asTexts(value);
    const empty = missing(map);
    if (required) {
      empty.forEach((lang) => gaps.push(`${prefix} · ${lang.toUpperCase()}`));
      return;
    }
    const filled = LANGS.filter((lang) => map[lang].trim());
    if (filled.length && filled.length < LANGS.length) {
      empty.forEach((lang) => gaps.push(`${prefix} · ${lang.toUpperCase()}`));
    }
  };
  add(`${question.id} · Question text`, question.text, true);
  add(`${question.id} · Hint`, question.hint, false);
  add(`${question.id} · Why we ask`, question.why, false);
  (question.answers || []).forEach((answer) => {
    add(`${question.id} · Answer ${answer.id} label`, answer.label, true);
    add(`${question.id} · Answer ${answer.id} synonyms`, answer.synonyms, false);
  });
  return {
    id: 'texts',
    label: 'Texts filled in all 3 languages',
    status: gaps.length ? 'warning' : 'ok',
    details: gaps,
  };
}

export function questionChecks(question, questions, products) {
  const start = firstQuestion(questions);
  const startId = start?.id || question.id;
  const reachable = walk(startId, questions).seen.has(question.id);
  const pathToEnd = walk(question.id, questions, { stopAtEnd: true }).reachedEnd
    || outgoing(question).includes('END');
  const everyNext = (question.answers || []).every((answer) => Boolean(answer.next));
  const checks = [
    {
      id: 'next-step',
      label: 'Every answer has a next step',
      status: everyNext ? 'ok' : 'warning',
    },
    {
      id: 'reachable',
      label: `Reachable from ${startId}`,
      status: reachable ? 'ok' : 'warning',
    },
    {
      id: 'path-end',
      label: 'Has a path to the end',
      status: pathToEnd ? 'ok' : 'warning',
    },
    {
      id: 'two-answers',
      label: 'At least two answers',
      status: (question.answers || []).length >= 2 ? 'ok' : 'warning',
    },
    textsCheck(question),
  ];
  const models = modelsCheck(question, products);
  if (models) checks.push(models);
  return checks;
}

export function hasCheckWarning(question, questions, products) {
  return questionChecks(question, questions, products).some((check) => check.status === 'warning');
}

export { outgoing };

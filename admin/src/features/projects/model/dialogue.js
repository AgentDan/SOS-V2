export const PHASES = [
  { id: 'situation', label: 'Situation' },
  { id: 'needs', label: 'Needs' },
  { id: 'confirmation', label: 'Confirmation' },
];

export const IMPORTANCE = [
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

export const ANSWER_FORMS = [
  { id: 'buttons', label: 'Buttons' },
  { id: 'slider', label: 'Slider' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'number', label: 'Number' },
];

export const ANSWER_DOES = [
  { id: 'need', label: 'Write a need' },
  { id: 'model', label: 'Set a model' },
];

const ANSWER_DOES_IDS = new Set(ANSWER_DOES.map((item) => item.id));

const ID_PATTERN = /^[A-Z0-9-]{2,12}$/;
const PHASE_IDS = new Set(PHASES.map((item) => item.id));
const IMPORTANCE_IDS = new Set(IMPORTANCE.map((item) => item.id));
const ANSWER_FORM_IDS = new Set(ANSWER_FORMS.map((item) => item.id));

function labelOf(list, id) {
  return list.find((item) => item.id === id)?.label || id;
}

function idOf(list, label) {
  return list.find((item) => item.label === label)?.id || label;
}

export function phaseLabel(id) {
  return labelOf(PHASES, id);
}

export function phaseId(label) {
  return idOf(PHASES, label);
}

export function importanceLabel(id) {
  return labelOf(IMPORTANCE, id);
}

export function importanceId(label) {
  return idOf(IMPORTANCE, label);
}

export function answerFormLabel(id) {
  return labelOf(ANSWER_FORMS, id);
}

export function answerFormId(label) {
  return idOf(ANSWER_FORMS, label);
}

export function answerDoesLabel(id) {
  return labelOf(ANSWER_DOES, id);
}

export function answerDoesId(label) {
  return idOf(ANSWER_DOES, label);
}

export function cardFromQuestion(question) {
  return {
    id: question.id,
    text: question.text || '',
    hint: question.hint || '',
    why: question.why || '',
    phase: question.phase,
    importance: question.importance,
    answerForm: question.answerForm,
    freeText: Boolean(question.freeText),
    helpButton: Boolean(question.helpButton),
    answers: (question.answers || []).map((answer) => ({
      id: answer.id,
      label: answer.label || '',
      synonyms: answer.synonyms || '',
      does: answer.does || 'need',
      productId: answer.productId || '',
      next: answer.next || '',
    })),
    rejectNext: question.rejectNext || 'END',
  };
}

export function cardsEqual(left, right) {
  return JSON.stringify(cardFromQuestion(left)) === JSON.stringify(cardFromQuestion(right));
}

export function saveBody(card) {
  return {
    text: card.text,
    hint: card.hint,
    why: card.why,
    phase: card.phase,
    importance: card.importance,
    answerForm: card.answerForm,
    freeText: card.freeText,
    helpButton: card.helpButton,
    answers: card.answers.map((answer) => ({
      id: answer.id,
      label: answer.label,
      synonyms: answer.synonyms,
      does: answer.does,
      productId: answer.productId || '',
      next: answer.next,
    })),
    rejectNext: card.rejectNext,
  };
}

export function nextAnswerId(answers) {
  let max = 0;
  for (const answer of answers || []) {
    const match = /^a(\d+)$/.exec(String(answer.id || ''));
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `a${max + 1}`;
}

export function newAnswer(answers) {
  return {
    id: nextAnswerId(answers),
    label: '',
    synonyms: '',
    does: 'need',
    productId: '',
    next: 'END',
  };
}

export function questionsWithDraft(questions, draft) {
  if (!draft) return questions;
  return questions.map((question) => (question.id === draft.id ? { ...question, ...draft } : question));
}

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

export function comesFrom(questionId, questions) {
  return questions
    .filter((question) => outgoing(question).includes(questionId))
    .map((question) => question.id);
}

export function goesTo(question) {
  const ids = [];
  for (const next of outgoing(question)) {
    if (next && next !== 'END' && !ids.includes(next)) ids.push(next);
  }
  return ids;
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
  ];
  const models = modelsCheck(question, products);
  if (models) checks.push(models);
  return checks;
}

export function hasCheckWarning(question, questions, products) {
  return questionChecks(question, questions, products).some((check) => check.status === 'warning');
}

export function phaseCounts(questions) {
  return PHASES.map((phase) => ({
    ...phase,
    count: questions.filter((question) => question.phase === phase.id).length,
  }));
}

export function usedPhaseCount(questions) {
  return new Set(questions.map((question) => question.phase)).size;
}

export function filterQuestions(questions, { query = '', phase = 'all' } = {}) {
  const needle = query.trim().toLowerCase();
  return questions.filter((question) => {
    if (phase !== 'all' && question.phase !== phase) return false;
    if (!needle) return true;
    return question.id.toLowerCase().includes(needle) || String(question.text || '').toLowerCase().includes(needle);
  });
}

export function groupedQuestions(questions) {
  return PHASES.map((phase) => ({
    ...phase,
    questions: questions.filter((question) => question.phase === phase.id),
  })).filter((phase) => phase.questions.length);
}

export function createQuestionError({ id, text, phase }) {
  const errors = {};
  const code = typeof id === 'string' ? id.trim() : '';
  if (!code) errors.id = 'Question code is required';
  else if (!ID_PATTERN.test(code)) {
    errors.id = 'Question code must be 2-12 characters and use only A-Z, 0-9 and hyphens';
  }
  const questionText = typeof text === 'string' ? text.trim() : '';
  if (!questionText) errors.text = 'Question text is required';
  else if (questionText.length > 300) errors.text = 'Question text must be 300 characters or fewer';
  if (!PHASE_IDS.has(phase)) errors.phase = 'Phase must be situation, needs or confirmation';
  return errors;
}

export function cardErrors(card, questions) {
  const errors = {};
  const ids = new Set(questions.map((question) => question.id));
  const text = typeof card.text === 'string' ? card.text.trim() : '';
  if (!text) errors.text = 'Question text is required';
  else if (text.length > 300) errors.text = 'Question text must be 300 characters or fewer';

  const hint = typeof card.hint === 'string' ? card.hint.trim() : '';
  if (hint.length > 300) errors.hint = 'Hint must be 300 characters or fewer';
  const why = typeof card.why === 'string' ? card.why.trim() : '';
  if (why.length > 300) errors.why = 'Why we ask must be 300 characters or fewer';

  if (!PHASE_IDS.has(card.phase)) errors.phase = 'Phase must be situation, needs or confirmation';
  if (!IMPORTANCE_IDS.has(card.importance)) errors.importance = 'Importance must be high, medium or low';
  if (!ANSWER_FORM_IDS.has(card.answerForm)) {
    errors.answerForm = 'Answer form must be buttons, slider, catalog or number';
  }
  if (card.freeText !== true && card.freeText !== false) errors.freeText = 'Free text must be true or false';
  if (card.helpButton !== true && card.helpButton !== false) {
    errors.helpButton = 'Help button must be true or false';
  }

  if (!Array.isArray(card.answers)) errors.answers = 'Answers must be a list';
  else if (card.answers.length > 10) errors.answers = 'A question can have up to 10 answers';
  else {
    const seen = new Set();
    card.answers.forEach((answer, index) => {
      const prefix = `answers.${index}`;
      const id = typeof answer.id === 'string' ? answer.id.trim() : '';
      if (!id) errors[`${prefix}.id`] = 'Answer id is required';
      else if (seen.has(id)) errors[`${prefix}.id`] = 'Answer id must be unique in this question';
      else seen.add(id);
      const label = typeof answer.label === 'string' ? answer.label.trim() : '';
      if (!label) errors[`${prefix}.label`] = 'Answer label is required';
      else if (label.length > 60) errors[`${prefix}.label`] = 'Answer label must be 60 characters or fewer';
      const synonyms = typeof answer.synonyms === 'string' ? answer.synonyms.trim() : '';
      if (typeof answer.synonyms !== 'string' || synonyms.length > 200) {
        errors[`${prefix}.synonyms`] = 'Synonyms must be 200 characters or fewer';
      }
      if (!ANSWER_DOES_IDS.has(answer.does)) {
        errors[`${prefix}.does`] = 'Answer action must be need or model';
      } else if (answer.does === 'model') {
        const productId = typeof answer.productId === 'string' ? answer.productId.trim() : '';
        if (!productId) errors[`${prefix}.productId`] = 'Choose a product for this answer';
      }
      const next = typeof answer.next === 'string' ? answer.next.trim() : '';
      if (!next) errors[`${prefix}.next`] = 'Next step is required';
      else if (next !== 'END' && !ids.has(next)) {
        errors[`${prefix}.next`] = 'Next step must be END or an existing question in this project';
      }
    });
  }

  const rejectNext = typeof card.rejectNext === 'string' ? card.rejectNext.trim() : '';
  if (!rejectNext) errors.rejectNext = 'Next step is required';
  else if (rejectNext !== 'END' && !ids.has(rejectNext)) {
    errors.rejectNext = 'Next step must be END or an existing question in this project';
  }
  return errors;
}

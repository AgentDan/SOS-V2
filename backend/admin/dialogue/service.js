import { publicQuestion } from './store.js';

const ID_PATTERN = /^[A-Z0-9-]{2,12}$/;
const PHASES = new Set(['situation', 'needs', 'confirmation']);
const IMPORTANCE = new Set(['high', 'medium', 'low']);
const ANSWER_FORMS = new Set(['buttons', 'slider', 'catalog', 'number']);
const MAX_QUESTIONS = 100;
const MAX_ANSWERS = 10;

function fail(message, code, field) {
  const error = new Error(message);
  error.code = code;
  error.field = field;
  throw error;
}

function trimString(value) {
  return typeof value === 'string' ? value.trim() : value;
}

function readId(value) {
  if (typeof value !== 'string' || !value.trim()) fail('Question code is required', 'FIELD', 'id');
  const id = value.trim();
  if (!ID_PATTERN.test(id)) {
    fail('Question code must be 2-12 characters and use only A-Z, 0-9 and hyphens', 'FIELD', 'id');
  }
  return id;
}

function readText(value) {
  if (typeof value !== 'string' || !value.trim()) fail('Question text is required', 'FIELD', 'text');
  const text = value.trim();
  if (text.length > 300) fail('Question text must be 300 characters or fewer', 'FIELD', 'text');
  return text;
}

function readOptionalText(value, field, label) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') fail(`${label} must be 300 characters or fewer`, 'FIELD', field);
  const text = value.trim();
  if (text.length > 300) fail(`${label} must be 300 characters or fewer`, 'FIELD', field);
  return text;
}

function readPhase(value) {
  const phase = trimString(value);
  if (!PHASES.has(phase)) fail('Phase must be situation, needs or confirmation', 'FIELD', 'phase');
  return phase;
}

function readImportance(value) {
  const importance = trimString(value);
  if (!IMPORTANCE.has(importance)) fail('Importance must be high, medium or low', 'FIELD', 'importance');
  return importance;
}

function readAnswerForm(value) {
  const answerForm = trimString(value);
  if (!ANSWER_FORMS.has(answerForm)) {
    fail('Answer form must be buttons, slider, catalog or number', 'FIELD', 'answerForm');
  }
  return answerForm;
}

function readBoolean(value, field, label) {
  if (value !== true && value !== false) fail(`${label} must be true or false`, 'FIELD', field);
  return value;
}

function knownIds(questions) {
  return new Set(questions.map((question) => question.id));
}

function readNext(value, field, ids) {
  if (typeof value !== 'string' || !value.trim()) fail('Next step is required', 'FIELD', field);
  const next = value.trim();
  if (next === 'END' || ids.has(next)) return next;
  fail('Next step must be END or an existing question in this project', 'FIELD', field);
}

async function readProductId(source, prefix, does, projectId, findProduct) {
  if (does !== 'model') return '';
  const productId = typeof source.productId === 'string' ? source.productId.trim() : '';
  if (!productId) fail('Choose a product for this answer', 'FIELD', `${prefix}.productId`);
  const product = await findProduct(projectId, productId);
  if (!product) fail('This product does not exist in this project', 'FIELD', `${prefix}.productId`);
  if (!product.modelId) fail('This product has no 3D model yet', 'FIELD', `${prefix}.productId`);
  return productId;
}

async function readAnswers(value, ids, projectId, findProduct) {
  if (!Array.isArray(value)) fail('Answers must be a list', 'FIELD', 'answers');
  if (value.length > MAX_ANSWERS) fail('A question can have up to 10 answers', 'FIELD', 'answers');
  const seen = new Set();
  const answers = [];
  for (let index = 0; index < value.length; index += 1) {
    const item = value[index];
    const prefix = `answers.${index}`;
    const source = item && typeof item === 'object' ? item : {};
    const id = typeof source.id === 'string' ? source.id.trim() : '';
    if (!id) fail('Answer id is required', 'FIELD', `${prefix}.id`);
    if (seen.has(id)) fail('Answer id must be unique in this question', 'FIELD', `${prefix}.id`);
    seen.add(id);

    if (typeof source.label !== 'string' || !source.label.trim()) {
      fail('Answer label is required', 'FIELD', `${prefix}.label`);
    }
    const label = source.label.trim();
    if (label.length > 60) fail('Answer label must be 60 characters or fewer', 'FIELD', `${prefix}.label`);

    const synonyms = source.synonyms === undefined || source.synonyms === null
      ? ''
      : source.synonyms;
    if (typeof synonyms !== 'string') {
      fail('Synonyms must be 200 characters or fewer', 'FIELD', `${prefix}.synonyms`);
    }
    const synonymsText = synonyms.trim();
    if (synonymsText.length > 200) {
      fail('Synonyms must be 200 characters or fewer', 'FIELD', `${prefix}.synonyms`);
    }

    const does = trimString(source.does);
    if (does !== 'need' && does !== 'model') {
      fail('Answer action must be need or model', 'FIELD', `${prefix}.does`);
    }

    answers.push({
      id,
      label,
      synonyms: synonymsText,
      does,
      productId: await readProductId(source, prefix, does, projectId, findProduct),
      next: readNext(source.next, `${prefix}.next`, ids),
    });
  }
  return answers;
}

async function readCard(body, questions, projectId, findProduct) {
  const source = body && typeof body === 'object' ? body : {};
  const ids = knownIds(questions);
  return {
    text: readText(source.text),
    hint: readOptionalText(source.hint, 'hint', 'Hint'),
    why: readOptionalText(source.why, 'why', 'Why we ask'),
    phase: readPhase(source.phase),
    importance: readImportance(source.importance),
    answerForm: readAnswerForm(source.answerForm),
    freeText: readBoolean(source.freeText, 'freeText', 'Free text'),
    helpButton: readBoolean(source.helpButton, 'helpButton', 'Help button'),
    answers: await readAnswers(source.answers, ids, projectId, findProduct),
    rejectNext: readNext(source.rejectNext, 'rejectNext', ids),
  };
}

function referencesQuestion(question, targetId) {
  if (question.rejectNext === targetId) return true;
  return (question.answers || []).some((answer) => answer.next === targetId);
}

function usedByMessage(questionId, users) {
  return `${questionId} is used as a next step by ${users.map((item) => item.id).join(', ')}`;
}

export function createDialogueService({ questions, findProduct }) {
  return {
    async list(projectId) {
      const list = await questions.list(projectId);
      return list.map(publicQuestion);
    },

    async create({ projectId, id, text, phase }) {
      const questionId = readId(id);
      const questionText = readText(text);
      const questionPhase = readPhase(phase);
      if (await questions.countByProject(projectId) >= MAX_QUESTIONS) {
        fail('A project can have up to 100 questions', 'FIELD', 'id');
      }
      if (await questions.get(projectId, questionId)) {
        fail('This question code is already used in this project', 'TAKEN', 'id');
      }
      const position = (await questions.maxPosition(projectId)) + 1;
      try {
        const created = await questions.create({
          projectId,
          id: questionId,
          position,
          text: questionText,
          hint: '',
          why: '',
          phase: questionPhase,
          importance: 'medium',
          answerForm: 'buttons',
          freeText: false,
          helpButton: false,
          answers: [],
          rejectNext: 'END',
        });
        return publicQuestion(created);
      } catch (err) {
        if (err.code === 'QUESTION_TAKEN') {
          fail('This question code is already used in this project', 'TAKEN', 'id');
        }
        throw err;
      }
    },

    async save({ projectId, questionId, body }) {
      const current = await questions.get(projectId, questionId);
      if (!current) fail('Question not found', 'NOT_FOUND');
      if (body && typeof body === 'object' && Object.hasOwn(body, 'id') && String(body.id).trim() !== current.id) {
        fail('Question code cannot be changed', 'FIELD', 'id');
      }
      const list = await questions.list(projectId);
      const card = await readCard(body, list, projectId, findProduct);
      const updated = await questions.replace(projectId, questionId, card);
      if (!updated) fail('Question not found', 'NOT_FOUND');
      return publicQuestion(updated);
    },

    async remove({ projectId, questionId }) {
      const current = await questions.get(projectId, questionId);
      if (!current) fail('Question not found', 'NOT_FOUND');
      const list = await questions.list(projectId);
      const users = list.filter((item) => item.id !== current.id && referencesQuestion(item, current.id));
      if (users.length) fail(usedByMessage(current.id, users), 'IN_USE');
      const removed = await questions.remove(projectId, questionId);
      if (!removed) fail('Question not found', 'NOT_FOUND');
    },

    removeProject(projectId) {
      return questions.removeProject(projectId);
    },
  };
}

import { allTexts, asTexts, emptyTexts, LANGS, pick } from '../../../shared/lang.js';
import { copyNeeds, needsForSave } from '../blocks/index.js';
import {
  firstQuestion,
  hasCheckWarning,
  outgoing,
  questionChecks,
} from './dialogueChecks.js';

export { firstQuestion, hasCheckWarning, questionChecks };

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
export const MAX_ANSWERS = 200;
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
    text: asTexts(question.text),
    hint: asTexts(question.hint),
    why: asTexts(question.why),
    phase: question.phase,
    importance: question.importance,
    answerForm: question.answerForm,
    freeText: Boolean(question.freeText),
    helpButton: Boolean(question.helpButton),
    answers: (question.answers || []).map((answer) => ({
      id: answer.id,
      label: asTexts(answer.label),
      synonyms: asTexts(answer.synonyms),
      does: answer.does || 'need',
      productId: answer.productId || '',
      next: answer.next || '',
      needs: copyNeeds(answer.needs),
    })),
    rejectNext: question.rejectNext || 'END',
  };
}

export function cardsEqual(left, right) {
  return JSON.stringify(cardFromQuestion(left)) === JSON.stringify(cardFromQuestion(right));
}

export function saveBody(card, needKeys = []) {
  return {
    text: asTexts(card.text),
    hint: asTexts(card.hint),
    why: asTexts(card.why),
    phase: card.phase,
    importance: card.importance,
    answerForm: card.answerForm,
    freeText: card.freeText,
    helpButton: card.helpButton,
    answers: card.answers.map((answer) => ({
      id: answer.id,
      label: asTexts(answer.label),
      synonyms: asTexts(answer.synonyms),
      does: answer.does,
      productId: answer.productId || '',
      next: answer.next,
      needs: needsForSave(answer.needs, needKeys),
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
    label: emptyTexts(),
    synonyms: emptyTexts(),
    does: 'need',
    productId: '',
    next: 'END',
    needs: [],
  };
}

export function questionsWithDraft(questions, draft) {
  if (!draft) return questions;
  return questions.map((question) => (question.id === draft.id ? { ...question, ...draft } : question));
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
    if (question.id.toLowerCase().includes(needle)) return true;
    return allTexts(question.text).some((text) => text.toLowerCase().includes(needle));
  });
}

export function questionTextFor(question) {
  return pick(question?.text, 'ru');
}

export function groupedQuestions(questions) {
  return PHASES.map((phase) => ({
    ...phase,
    questions: questions.filter((question) => question.phase === phase.id),
  })).filter((phase) => phase.questions.length);
}

function putLangErrors(errors, field, map, label, max, required) {
  const texts = asTexts(map);
  if (required) {
    LANGS.forEach((lang) => {
      if (!texts[lang].trim()) errors[`${field}.${lang}`] = `${label} is required in all 3 languages`;
    });
  } else {
    const filled = LANGS.filter((lang) => texts[lang].trim());
    if (filled.length && filled.length < LANGS.length) {
      LANGS.forEach((lang) => {
        if (!texts[lang].trim()) {
          errors[`${field}.${lang}`] = `${label} must be filled in all 3 languages or left empty`;
        }
      });
    }
  }
  LANGS.forEach((lang) => {
    if (texts[lang].trim().length > max) {
      errors[`${field}.${lang}`] = `${label} must be ${max} characters or fewer`;
    }
  });
}

export function langErrorMap(errors, field) {
  const map = {};
  LANGS.forEach((lang) => {
    if (errors[`${field}.${lang}`]) map[lang] = errors[`${field}.${lang}`];
  });
  return map;
}

export function createQuestionError({ id, text, phase }) {
  const errors = {};
  const code = typeof id === 'string' ? id.trim() : '';
  if (!code) errors.id = 'Question code is required';
  else if (!ID_PATTERN.test(code)) {
    errors.id = 'Question code must be 2-12 characters and use only A-Z, 0-9 and hyphens';
  }
  putLangErrors(errors, 'text', text, 'Question text', 300, true);
  if (!PHASE_IDS.has(phase)) errors.phase = 'Phase must be situation, needs or confirmation';
  return errors;
}

export function cardErrors(card, questions) {
  const errors = {};
  const ids = new Set(questions.map((question) => question.id));
  putLangErrors(errors, 'text', card.text, 'Question text', 300, true);
  putLangErrors(errors, 'hint', card.hint, 'Hint', 300, false);
  putLangErrors(errors, 'why', card.why, 'Why we ask', 300, false);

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
  else if (card.answers.length > MAX_ANSWERS) errors.answers = `A question can have up to ${MAX_ANSWERS} answers`;
  else {
    const seen = new Set();
    card.answers.forEach((answer, index) => {
      const prefix = `answers.${index}`;
      const id = typeof answer.id === 'string' ? answer.id.trim() : '';
      if (!id) errors[`${prefix}.id`] = 'Answer id is required';
      else if (seen.has(id)) errors[`${prefix}.id`] = 'Answer id must be unique in this question';
      else seen.add(id);
      putLangErrors(errors, `${prefix}.label`, answer.label, 'Answer label', 60, true);
      putLangErrors(errors, `${prefix}.synonyms`, answer.synonyms, 'Synonyms', 200, false);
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

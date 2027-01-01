import { localizeQuestion } from '../../dialog/langs.js';

const UNSUPPORTED_FORMS = new Set(['slider', 'number']);

export const DONE_STATE = { reply: '', question: null, done: true };

function replyFor(question) {
  const hint = typeof question.hint === 'string' ? question.hint : '';
  return hint ? hint : (typeof question.text === 'string' ? question.text : '');
}

export function toClientQuestion(question) {
  const form = question.answerForm;
  const hideOptions = UNSUPPORTED_FORMS.has(form);
  return {
    id: question.id,
    form,
    text: typeof question.text === 'string' ? question.text : '',
    options: hideOptions
      ? []
      : (question.answers || []).map((answer) => ({
        id: answer.id,
        label: answer.label,
      })),
  };
}

export function turnFor(question, lang) {
  const localized = localizeQuestion(question, lang);
  return {
    reply: replyFor(localized),
    question: toClientQuestion(localized),
    done: false,
  };
}

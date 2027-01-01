export const CLIENT_SCREEN_LANGS = ['ru', 'en', 'sr'];
export const UNSUPPORTED_FORM = 'эта форма ответа пока не поддерживается';
export const DIALOG_DONE = 'Диалог закончен';
export const NO_TEST_CLIENT = 'Нет тестового клиента. Создайте клиента этого проекта в Users и отметьте Test client';

const CHOICE_FORMS = new Set(['buttons', 'catalog']);

export function isChoiceForm(form) {
  return CHOICE_FORMS.has(form);
}

export function questionOptions(question) {
  return Array.isArray(question?.options) ? question.options : [];
}

export function turnFromPayload(data) {
  return {
    reply: typeof data?.reply === 'string' ? data.reply : '',
    question: data?.question || null,
    done: data?.done === true,
  };
}

export function staleQuestionFromError(error) {
  if (error?.status !== 409) return null;
  const data = error.data;
  if (!data || typeof data !== 'object') return null;
  if (!data.question && data.done !== true && typeof data.reply !== 'string') return null;
  return turnFromPayload(data);
}

export function formAnswer(question, value) {
  return {
    type: 'form',
    questionId: question.id,
    form: question.form,
    value,
  };
}

export function textAnswer(text) {
  return { type: 'text', text };
}

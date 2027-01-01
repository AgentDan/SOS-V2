import { isCutField } from './turns.js';
import { pultPick, questionById, turnQuestionId } from './pult.js';

function asObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || isCutField(value)) return null;
  return value;
}

function quoted(text) {
  return `«${text}»`;
}

function answerLabelById(questions, questionId, answerId) {
  if (!answerId) return '';
  const question = questionById(questions, questionId);
  const fromQuestion = (question?.answers || []).find((item) => item.id === answerId);
  if (fromQuestion) return pultPick(fromQuestion.label) || '';
  for (const item of questions || []) {
    const found = (item.answers || []).find((answer) => answer.id === answerId);
    if (found) return pultPick(found.label) || '';
  }
  return '';
}

function questionTextById(questions, questionId) {
  const question = questionById(questions, questionId);
  if (!question) return '';
  return pultPick(question.text) || '';
}

function blockName(step) {
  if (typeof step?.block === 'string' && step.block.trim()) return step.block;
  if (typeof step?.id === 'string' && step.id) return step.id;
  return '';
}

function phraseCL1(step, questions, turn) {
  const input = asObject(step.input);
  const type = input?.type || turn?.packetType || '';
  const payload = asObject(input?.payload) || {};
  if (type === 'open') return 'Клиент открыл чат';
  if (type === 'text') {
    if (typeof payload.text !== 'string' || !payload.text) return '';
    return `Клиент написал ${quoted(payload.text)}`;
  }
  if (type === 'answer') {
    const questionId = payload.questionId || turnQuestionId(turn);
    const answerId = payload.value;
    const label = answerLabelById(questions, questionId, answerId);
    if (!label) return '';
    return `Клиент нажал кнопку ${quoted(label)}`;
  }
  return '';
}

function phraseAI1(step, questions, turn) {
  const output = asObject(step.output);
  if (!output || !Array.isArray(output.matches)) return '';
  if (output.matches.length !== 1) return 'совпадения нет';
  const label = answerLabelById(questions, turnQuestionId(turn), output.matches[0]);
  if (!label) return '';
  return `Фраза совпала с вариантом ${quoted(label)}`;
}

function phraseDM1(step, questions, turn) {
  const output = asObject(step.output);
  const answerId = typeof output?.answerId === 'string' ? output.answerId : '';
  if (!answerId) return '';
  const label = answerLabelById(questions, turnQuestionId(turn), answerId);
  if (!label) return '';
  return `Ответ понят: ${quoted(label)}`;
}

function phraseDM2(step) {
  const remembered = asObject(asObject(step.output)?.remembered);
  if (!remembered?.answerId) return '';
  return 'Записан ответ клиента';
}

function phraseSC1(step) {
  const scene = asObject(asObject(step.output)?.scene) || asObject(step.output);
  const items = Array.isArray(scene?.items) ? scene.items : null;
  if (!items) return '';
  const names = items
    .map((item) => (typeof item?.name === 'string' ? item.name.trim() : ''))
    .filter(Boolean);
  if (!items.length) return 'На сцене пусто';
  if (!names.length) return '';
  return `На сцене: ${names.join(', ')}`;
}

function phraseDM5(step, questions) {
  const output = asObject(step.output);
  if (!output) return '';
  if (output.done === true) return 'Вопросы закончились';
  const questionId = typeof output.currentQuestionId === 'string' ? output.currentQuestionId : '';
  if (!questionId) return '';
  const text = questionTextById(questions, questionId);
  if (!text) return '';
  return `Следующий вопрос: ${quoted(text)}`;
}

function phraseDM6(step) {
  const output = asObject(step.output);
  if (!output) return '';
  if (output.done === true) return 'Клиенту отправлено сообщение о конце';
  if (output.question && typeof output.question === 'object') return 'Клиенту отправлен вопрос';
  return '';
}

const BUILDERS = {
  'CL-1': phraseCL1,
  'AI-1': phraseAI1,
  'DM-1': phraseDM1,
  'DM-2': phraseDM2,
  'SC-1': phraseSC1,
  'DM-5': phraseDM5,
  'DM-6': phraseDM6,
};

export function stepPhrase(step, { questions, turn } = {}) {
  if (!step) return { text: '', failed: false };
  if (step.error) {
    return { text: String(step.error), failed: true };
  }
  const builder = BUILDERS[step.id];
  const built = builder ? builder(step, questions, turn) : '';
  if (built) return { text: built, failed: false };
  return { text: blockName(step), failed: false };
}

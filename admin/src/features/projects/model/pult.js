import { pick } from '../../../shared/lang.js';
import { isPultBlockCode } from './pultBlocks.js';
import { isCutField, shortClientId } from './turns.js';

export function turnSteps(turn) {
  return Array.isArray(turn?.steps) ? turn.steps : [];
}

export function highlightForTurn(turn) {
  const involved = new Set();
  const failed = new Set();
  for (const step of turnSteps(turn)) {
    const code = step?.id;
    if (!isPultBlockCode(code)) continue;
    involved.add(code);
    if (step.error) failed.add(code);
  }
  return { involved, failed };
}

export function mergeNewTurns(loaded, newestPage) {
  const previous = Array.isArray(loaded) ? loaded : [];
  const incoming = Array.isArray(newestPage?.turns) ? newestPage.turns : [];
  const seen = new Set();
  const turns = [];
  for (const turn of incoming) {
    if (!turn?.id || seen.has(turn.id)) continue;
    seen.add(turn.id);
    turns.push(turn);
  }
  for (const turn of previous) {
    if (!turn?.id || seen.has(turn.id)) continue;
    seen.add(turn.id);
    turns.push(turn);
  }
  return turns;
}

export function nextSelectedTurnId({ turns, selectedId, watchingNewest }) {
  const list = Array.isArray(turns) ? turns : [];
  if (!list.length) return null;
  if (watchingNewest) return list[0].id;
  if (selectedId && list.some((item) => item.id === selectedId)) return selectedId;
  return list[0].id;
}

export function neighborTurnId(turns, selectedId, direction) {
  const list = Array.isArray(turns) ? turns : [];
  const index = list.findIndex((item) => item.id === selectedId);
  if (index < 0) return list[0]?.id || null;
  const next = index + direction;
  if (next < 0 || next >= list.length) return selectedId;
  return list[next].id;
}

function questionById(questions, id) {
  if (!id) return null;
  return (questions || []).find((item) => item.id === id) || null;
}

function questionLabel(questions, id, lang) {
  if (!id) return '';
  const question = questionById(questions, id);
  if (!question) return id;
  return pick(question.text, lang) || id;
}

function answerLabel(questions, questionId, answerId, lang) {
  if (!answerId) return '';
  const question = questionById(questions, questionId);
  const answer = (question?.answers || []).find((item) => item.id === answerId);
  if (!answer) return answerId;
  return pick(answer.label, lang) || answerId;
}

function entryPacket(turn) {
  const steps = turnSteps(turn);
  const entry = steps.find((step) => step.id === 'CL-1') || steps[0] || null;
  const input = entry?.input;
  if (!input || typeof input !== 'object' || isCutField(input)) return null;
  return input;
}

export function clientActionText(turn, questions) {
  const lang = turn?.lang || 'ru';
  const packet = entryPacket(turn);
  const type = turn?.packetType || packet?.type || '';
  if (type === 'text') {
    const text = packet?.payload?.text;
    return typeof text === 'string' ? text : '';
  }
  if (type === 'answer') {
    const questionId = packet?.payload?.questionId;
    const answerId = packet?.payload?.value;
    const questionText = questionLabel(questions, questionId, lang);
    const chosen = answerLabel(questions, questionId, answerId, lang);
    if (questionText && chosen) return `${questionText}: ${chosen}`;
    return chosen || questionText;
  }
  return '';
}

function lastClientOutput(turn) {
  const steps = turnSteps(turn);
  for (let index = steps.length - 1; index >= 0; index -= 1) {
    const output = steps[index]?.output;
    if (!output || typeof output !== 'object' || isCutField(output)) continue;
    if (typeof output.reply === 'string' || output.question || output.done === true) {
      return output;
    }
  }
  return null;
}

export function systemReplyText(turn, questions) {
  const output = lastClientOutput(turn);
  if (!output) return '';
  const lang = turn?.lang || 'ru';
  const parts = [];
  if (typeof output.reply === 'string' && output.reply) parts.push(output.reply);
  const questionId = output.question?.id;
  if (questionId) {
    parts.push(questionLabel(questions, questionId, lang));
  } else if (typeof output.question?.text === 'string' && output.question.text) {
    parts.push(output.question.text);
  }
  return parts.join('\n');
}

export function clientLogin(userId, users) {
  const user = (users || []).find((item) => item.id === userId);
  if (user?.login) return { login: user.login, deleted: false, test: user.test === true };
  return { login: shortClientId(userId), deleted: true, test: false };
}

export function dialogStatusLabel(status) {
  if (status === 'not-started') return 'Not started';
  if (status === 'in-progress') return 'In progress';
  if (status === 'done') return 'Done';
  if (status === 'no-project') return 'No project';
  return status || '';
}

export function dialogQuestionLabel(text, id) {
  if (typeof text === 'string' && text.trim()) return text;
  return id || '';
}

export function blockStepInTurn(turn, code) {
  return turnSteps(turn).find((step) => step.id === code) || null;
}

export function isTypingTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  return target.isContentEditable === true;
}

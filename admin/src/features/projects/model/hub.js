import { asTexts } from '../../../shared/lang.js';
import { isHubBlockCode } from '../blocks/index.js';
import { isCutField, shortClientId } from './turns.js';

export function hubPick(value) {
  if (typeof value === 'string') return value.trim();
  const map = asTexts(value);
  if (map.ru.trim()) return map.ru;
  if (map.en.trim()) return map.en;
  return '';
}

export function turnSteps(turn) {
  return Array.isArray(turn?.steps) ? turn.steps : [];
}

export function highlightForTurn(turn) {
  const involved = new Set();
  const failed = new Set();
  for (const step of turnSteps(turn)) {
    const code = step?.id;
    if (!isHubBlockCode(code)) continue;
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

export function isOpenTurn(turn) {
  return turn?.packetType === 'open';
}

export function isUndoneTurn(turn) {
  return turn?.undone === true;
}

export function visibleTurns(turns, showOpenTurns) {
  const list = (Array.isArray(turns) ? turns : []).filter((turn) => !isUndoneTurn(turn));
  if (showOpenTurns) return list;
  return list.filter((turn) => !isOpenTurn(turn));
}

export function hasTurnSummary(summary) {
  if (!summary || typeof summary !== 'object') return false;
  return Boolean(
    summary.questionId
    || summary.answerId
    || (typeof summary.text === 'string' && summary.text)
    || summary.understood === false,
  );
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

export function questionById(questions, id) {
  if (!id) return null;
  return (questions || []).find((item) => item.id === id) || null;
}

function questionLabel(questions, id) {
  if (!id) return '';
  const question = questionById(questions, id);
  if (!question) return id;
  return hubPick(question.text) || id;
}

function answerLabel(questions, questionId, answerId) {
  if (!answerId) return '';
  const question = questionById(questions, questionId);
  const answer = (question?.answers || []).find((item) => item.id === answerId);
  if (!answer) return answerId;
  return hubPick(answer.label) || answerId;
}

function entryPacket(turn) {
  const steps = turnSteps(turn);
  const entry = steps.find((step) => step.id === 'CL-1') || steps[0] || null;
  const input = entry?.input;
  if (!input || typeof input !== 'object' || isCutField(input)) return null;
  return input;
}

function rememberedAnswer(turn) {
  const output = turnSteps(turn).find((step) => step.id === 'DM-2')?.output;
  if (!output || typeof output !== 'object' || isCutField(output)) return null;
  const remembered = output.remembered;
  if (!remembered || typeof remembered !== 'object' || isCutField(remembered)) return null;
  return remembered;
}

export function turnQuestionId(turn) {
  if (typeof turn?.questionId === 'string' && turn.questionId) return turn.questionId;
  const summary = turn?.summary;
  if (typeof summary?.questionId === 'string' && summary.questionId) return summary.questionId;
  const packet = entryPacket(turn);
  if (typeof packet?.payload?.questionId === 'string' && packet.payload.questionId) {
    return packet.payload.questionId;
  }
  const remembered = rememberedAnswer(turn);
  if (typeof remembered?.questionId === 'string' && remembered.questionId) return remembered.questionId;
  return '';
}

export function turnQuestionText(turn, questions) {
  const questionId = turnQuestionId(turn);
  if (questionId) return questionLabel(questions, questionId);
  return '';
}

export function turnAnswerText(turn, questions) {
  const summary = turn?.summary;
  const packet = entryPacket(turn);
  const type = turn?.packetType || packet?.type || '';
  if (type === 'text') {
    const text = typeof summary?.text === 'string' ? summary.text : packet?.payload?.text;
    return typeof text === 'string' && text ? `«${text}»` : '';
  }
  if (type === 'answer') {
    const questionId = turnQuestionId(turn);
    const answerId = summary?.answerId || packet?.payload?.value || rememberedAnswer(turn)?.answerId;
    const chosen = answerLabel(questions, questionId, answerId);
    return chosen || '';
  }
  return '';
}

export function turnUnderstood(turn) {
  if (turn?.summary && Object.hasOwn(turn.summary, 'understood')) return turn.summary.understood;
  if (turn?.packetType === 'text') {
    const dm1 = turnSteps(turn).find((step) => step.id === 'DM-1');
    const output = dm1?.output;
    return Boolean(
      dm1
      && !dm1.error
      && output
      && typeof output === 'object'
      && !isCutField(output)
      && typeof output.answerId === 'string'
      && output.answerId,
    );
  }
  return null;
}

export function clientActionText(turn, questions) {
  const packet = entryPacket(turn);
  const type = turn?.packetType || packet?.type || '';
  if (type === 'text') {
    const text = packet?.payload?.text;
    return typeof text === 'string' ? text : '';
  }
  if (type === 'answer') {
    const questionId = packet?.payload?.questionId;
    const answerId = packet?.payload?.value;
    const questionText = questionLabel(questions, questionId);
    const chosen = answerLabel(questions, questionId, answerId);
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

export function clientSaw(turn, questions) {
  const output = lastClientOutput(turn);
  const questionId = output?.question?.id || '';
  const question = questionId ? questionById(questions, questionId) : null;
  const hint = question ? hubPick(question.hint) : '';
  const questionText = questionId
    ? (questionLabel(questions, questionId) || (typeof output?.question?.text === 'string' ? output.question.text : ''))
    : (typeof output?.question?.text === 'string' ? output.question.text : '');
  let reply = '';
  if (hint) reply = hint;
  else if (typeof output?.reply === 'string') reply = output.reply;
  if (!output && turnUnderstood(turn) === false) {
    const currentId = turnQuestionId(turn);
    return {
      reply: '',
      question: currentId ? questionLabel(questions, currentId) : '',
      done: false,
    };
  }
  return {
    reply,
    question: questionText,
    done: output?.done === true,
  };
}

export function systemReplyText(turn, questions) {
  const seen = clientSaw(turn, questions);
  const parts = [];
  if (seen.reply) parts.push(seen.reply);
  if (seen.question) parts.push(seen.question);
  return parts.join('\n');
}

export function clientLogin(userId, users) {
  const user = (users || []).find((item) => item.id === userId);
  if (user?.login) return { login: user.login, deleted: false, test: user.test === true };
  return { login: shortClientId(userId), deleted: true, test: false };
}

export function dialogStatusLabel(status) {
  if (status === 'not-started') return 'Не начат';
  if (status === 'in-progress') return 'Идёт';
  if (status === 'done') return 'Завершён';
  if (status === 'no-project') return 'Нет проекта';
  return status || '';
}

export function dialogQuestionLabel(text, id, questions) {
  const fromCatalog = questionById(questions, id);
  if (fromCatalog) return hubPick(fromCatalog.text) || id || '';
  if (typeof text === 'string' && text.trim()) return text;
  return id || '';
}

export function dialogAnswerLabel(questions, questionId, answerId, fallback) {
  const label = answerLabel(questions, questionId, answerId);
  if (label && label !== answerId) return label;
  if (typeof fallback === 'string' && fallback.trim()) return fallback;
  return label || '';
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

export function answerTurns(turns) {
  return (Array.isArray(turns) ? turns : []).filter((turn) => !isOpenTurn(turn) && !isUndoneTurn(turn));
}

export function questionLineText(question) {
  return hubPick(question?.text);
}

export function filterHubQuestions(questions, query) {
  const list = Array.isArray(questions) ? questions : [];
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return list;
  return list.filter((question) => questionLineText(question).toLowerCase().includes(needle));
}

export function neighborQuestionId(questions, selectedId, direction) {
  const list = Array.isArray(questions) ? questions : [];
  const index = list.findIndex((item) => item.id === selectedId);
  if (index < 0) return list[0]?.id || null;
  const next = index + direction;
  if (next < 0 || next >= list.length) return selectedId;
  return list[next].id;
}

export function answeredQuestionIds(dialog) {
  const ids = new Set();
  for (const step of Array.isArray(dialog?.steps) ? dialog.steps : []) {
    if (typeof step?.questionId === 'string' && step.questionId) ids.add(step.questionId);
  }
  return ids;
}

export function answersProgress(dialog, questions) {
  const total = Array.isArray(questions) ? questions.length : 0;
  return { answered: answeredQuestionIds(dialog).size, total };
}

export function projectClients(users, projectId) {
  return (Array.isArray(users) ? users : []).filter((user) => {
    const role = user?.role || user?.type;
    return role === 'client' && user.projectId === projectId;
  });
}

export function defaultHubClientId(turns, users, projectId) {
  const newest = answerTurns(turns)[0];
  if (newest?.userId) return newest.userId;
  return projectClients(users, projectId)[0]?.id || '';
}

export function turnsForQuestion(turns, userId, questionId) {
  if (!userId || !questionId) return [];
  return answerTurns(turns).filter((turn) => (
    turn.userId === userId && turnQuestionId(turn) === questionId
  ));
}

export function newestClientTurn(turns, userId) {
  if (!userId) return null;
  return answerTurns(turns).find((turn) => turn.userId === userId) || null;
}

export function currentDialogTurns(turns, dialog) {
  if (!dialog || !dialog.startedAt) return [];
  const started = new Date(dialog.startedAt).getTime();
  if (Number.isNaN(started)) return [];
  return (Array.isArray(turns) ? turns : []).filter((turn) => {
    if (isUndoneTurn(turn)) return false;
    const at = new Date(turn?.at).getTime();
    return !Number.isNaN(at) && at >= started;
  });
}

export function canStepBack({ test, deleted, dialog }) {
  if (!test || deleted) return false;
  const steps = Array.isArray(dialog?.steps) ? dialog.steps : [];
  const count = Number.isInteger(dialog?.answeredCount) ? dialog.answeredCount : steps.length;
  return count > 0;
}

export function questionAnswerOptions(question) {
  return (Array.isArray(question?.answers) ? question.answers : []).map((answer) => ({
    id: answer.id,
    label: hubPick(answer.label) || answer.id,
  }));
}

export function hubClientChoices(users, projectId, turns) {
  const clients = projectClients(users, projectId);
  const seen = new Set(clients.map((item) => item.id));
  const extra = [];
  for (const turn of answerTurns(turns)) {
    if (!turn?.userId || seen.has(turn.userId)) continue;
    seen.add(turn.userId);
    const known = (users || []).find((item) => item.id === turn.userId);
    extra.push(known || { id: turn.userId, login: '', projectId, role: 'client', test: false });
  }
  return [...clients, ...extra];
}

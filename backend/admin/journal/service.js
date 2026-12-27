import { randomUUID } from 'node:crypto';
import {
  ABANDONED_AFTER_MINUTES,
  MAX_TURNS,
  emptyTurn,
  listItem,
  publicConversation,
} from './store.js';

export { ABANDONED_AFTER_MINUTES, MAX_TURNS };

function clockMs(now) {
  if (typeof now === 'function') return now();
  return Date.now();
}

function isoNow(now) {
  return new Date(clockMs(now)).toISOString();
}

function shownTurn({ n, at, lang, questionId, reply, question }) {
  return emptyTurn({
    n,
    at,
    lang,
    questionId: questionId || null,
    reply: typeof reply === 'string' ? reply : '',
    question: typeof question === 'string' ? question : '',
  });
}

function canAddTurn(conversation) {
  return (conversation.turns || []).length < MAX_TURNS;
}

export function createJournalService({ journal, now } = {}) {
  async function openConversation({ projectId, userId, login, lang, questionId, reply, question }) {
    const at = isoNow(now);
    try {
      return await journal.insert({
        id: randomUUID(),
        projectId,
        userId,
        login: typeof login === 'string' ? login : '',
        startedAt: at,
        lastAt: at,
        endedAt: null,
        status: 'active',
        lang,
        turns: [shownTurn({ n: 1, at, lang, questionId, reply, question })],
      });
    } catch (err) {
      if (err?.code === 11000) {
        return journal.findActive(projectId, userId);
      }
      throw err;
    }
  }

  async function noteShown(event) {
    const active = await journal.findActive(event.projectId, event.userId);
    if (active) return active;
    if (!event.questionId) return null;
    return openConversation(event);
  }

  async function noteAnswer(event) {
    let conversation = await journal.findActive(event.projectId, event.userId);
    if (!conversation) {
      conversation = await openConversation({
        projectId: event.projectId,
        userId: event.userId,
        login: event.login,
        lang: event.lang,
        questionId: event.shown?.questionId,
        reply: event.shown?.reply,
        question: event.shown?.question,
      });
    }
    if (!conversation) return null;

    const at = isoNow(now);
    const turns = Array.isArray(conversation.turns) ? conversation.turns.slice() : [];
    let last = turns[turns.length - 1];
    if (!last || last.input != null) {
      if (!canAddTurn({ turns })) {
        conversation.lastAt = at;
        conversation.lang = event.lang || conversation.lang;
        return journal.replace(conversation);
      }
      last = shownTurn({
        n: turns.length + 1,
        at,
        lang: event.lang,
        questionId: event.shown?.questionId,
        reply: event.shown?.reply,
        question: event.shown?.question,
      });
      turns.push(last);
    }

    last.lang = event.lang || last.lang;
    last.input = event.input;
    last.understood = event.understood === true;
    last.answeredAt = at;
    if (event.input === 'text') last.text = event.text;
    else last.text = null;

    if (event.understood === true) {
      last.answerId = event.answerId || null;
      last.answerLabel = event.answerLabel || null;
      last.productId = event.productId ?? null;
    } else {
      last.answerId = null;
      last.answerLabel = null;
      last.productId = null;
    }

    const next = event.next;
    if (next?.questionId && canAddTurn({ turns })) {
      turns.push(shownTurn({
        n: turns.length + 1,
        at,
        lang: event.lang,
        questionId: next.questionId,
        reply: next.reply,
        question: next.question,
      }));
    }

    conversation.turns = turns;
    conversation.lastAt = at;
    conversation.lang = event.lang || conversation.lang;
    if (event.done === true) {
      conversation.status = 'finished';
      conversation.endedAt = at;
    }
    return journal.replace(conversation);
  }

  async function noteRestart(event) {
    const conversation = await journal.findActive(event.projectId, event.userId);
    if (!conversation) return null;
    const at = isoNow(now);
    conversation.status = 'restarted';
    conversation.endedAt = at;
    conversation.lastAt = at;
    return journal.replace(conversation);
  }

  return {
    async record(event) {
      if (!event || typeof event !== 'object') return null;
      if (event.type === 'shown') return noteShown(event);
      if (event.type === 'answer') return noteAnswer(event);
      if (event.type === 'restart') return noteRestart(event);
      return null;
    },

    async list(projectId, { limit = 50, before } = {}) {
      const page = await journal.list(projectId, { limit, before });
      const nowMs = clockMs(now);
      return {
        conversations: page.conversations.map((item) => listItem(item, nowMs)),
        hasMore: page.hasMore === true,
      };
    },

    async summary(projectId) {
      return journal.summary(projectId, clockMs(now));
    },

    async get(projectId, conversationId) {
      const found = await journal.get(projectId, conversationId);
      return publicConversation(found, clockMs(now));
    },

    removeProject(projectId) {
      return journal.removeProject(projectId);
    },
  };
}

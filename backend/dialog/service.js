import { readLang } from '../i18n/texts.js';
import { assembleScene, sceneStep } from '../scene/build-scene.js';
import { createPacket } from '../pipeline/packets.js';
import { router } from '../pipeline/router.js';
import { runTurn } from '../pipeline/run-turn.js';
import { createTrace } from '../pipeline/trace.js';
import { matchSynonyms } from '../understanding/synonyms.js';
import { receive } from '../understanding/receive.js';
import { remember } from '../profile/remember.js';
import { findQuestion, nextQuestion } from '../director/next-question.js';
import { localizeQuestion } from './langs.js';
import { compose, DONE_STATE, turnFor } from '../response/compose.js';

const UNSUPPORTED_FORMS = new Set(['slider', 'number']);
const CHOICE_FORMS = new Set(['buttons', 'catalog']);

export class DialogFault extends Error {
  constructor(status, payload) {
    super(typeof payload?.error === 'string' ? payload.error : 'dialog');
    this.status = status;
    this.payload = payload;
  }
}

function fail(status, payload) {
  throw new DialogFault(status, payload);
}

function turnNumber(profile) {
  const answers = Array.isArray(profile?.answers) ? profile.answers.length : 0;
  return answers + 1;
}

function continueTurn(packet, ctx) {
  return ctx.unresolved !== true && packet.type !== 'open';
}

function entryStep(packet, ctx) {
  if (packet.type !== 'answer') return packet;

  const state = turnFor(ctx.current, ctx.lang);
  const body = ctx.body || {};
  if (body.questionId !== ctx.profile.currentQuestionId) {
    fail(409, state);
  }
  if (UNSUPPORTED_FORMS.has(ctx.current.answerForm) || !CHOICE_FORMS.has(ctx.current.answerForm)) {
    fail(400, { error: 'Эта форма ответа пока не поддерживается' });
  }
  const chosen = (ctx.current.answers || []).find((item) => item.id === body.value);
  if (!chosen) {
    fail(400, { error: 'Неизвестный ответ' });
  }
  return packet;
}

const STEPS = [
  {
    id: '1',
    block: '1 Entry',
    file: 'backend/dialog/service.js',
    run: entryStep,
  },
  {
    id: '2A',
    block: '2 AI layer 1 (code)',
    file: 'backend/understanding/synonyms.js',
    when: (packet) => packet.type === 'text',
    run: matchSynonyms,
  },
  {
    id: '5',
    block: '5 Receive · Understand',
    file: 'backend/understanding/receive.js',
    when: continueTurn,
    run: receive,
  },
  {
    id: '6',
    block: '6 Remember',
    file: 'backend/profile/remember.js',
    when: continueTurn,
    run: remember,
  },
  {
    id: '11',
    block: '11 Scene',
    file: 'backend/scene/build-scene.js',
    when: (packet, ctx) => ctx.unresolved !== true,
    run: sceneStep,
  },
  {
    id: '12',
    block: '12 Next step',
    file: 'backend/director/next-question.js',
    when: (packet, ctx) => ctx.unresolved !== true,
    run: nextQuestion,
  },
  {
    id: '13',
    block: '13 Response',
    file: 'backend/response/compose.js',
    when: (packet, ctx) => ctx.unresolved !== true,
    run: compose,
  },
];

function stepsFor(packet) {
  const allowed = new Set(router(packet));
  return STEPS.filter((step) => allowed.has(step.id));
}

export function createDialogService({ profiles, questions, findProduct, turns, journal }) {
  async function loadQuestions(projectId) {
    return questions.list(projectId);
  }

  async function sceneFor(profile, projectId, lang) {
    return assembleScene({
      answers: profile?.answers,
      projectId,
      lang,
      findProduct,
    });
  }

  async function withScene(state, profile, projectId, lang) {
    return {
      ...state,
      scene: await sceneFor(profile, projectId, lang),
    };
  }

  async function persistTrace(trace) {
    if (!turns || !trace) return;
    try {
      await turns.add(trace.toRecord());
    } catch {
      console.error('Could not save the turn trace');
    }
  }

  async function persistJournal(event) {
    if (!journal || !event) return;
    try {
      await journal.record(event);
    } catch {
      console.error('Could not save the journal');
    }
  }

  function shownFrom(question, lang, state) {
    const view = state?.question
      ? { questionId: state.question.id, reply: state.reply || '', question: state.question.text || '' }
      : null;
    if (view?.questionId) return view;
    if (!question) return { questionId: null, reply: '', question: '' };
    const turn = turnFor(question, lang);
    return {
      questionId: turn.question?.id || question.id,
      reply: turn.reply || '',
      question: turn.question?.text || '',
    };
  }

  function answerLabelFor(question, answerId, lang) {
    const localized = localizeQuestion(question, lang);
    const chosen = (localized?.answers || []).find((item) => item.id === answerId);
    return typeof chosen?.label === 'string' ? chosen.label : '';
  }

  async function runPipeline({ packet, ctx }) {
    const trace = createTrace({
      projectId: ctx.projectId,
      userId: ctx.userId,
      turn: packet.turn,
      lang: ctx.lang,
      packetType: packet.type,
    });
    try {
      await runTurn({
        steps: stepsFor(packet),
        packet,
        ctx,
        trace,
      });
      if (ctx.unresolved) {
        const state = turnFor(ctx.current, ctx.lang);
        ctx.clientState = await withScene(state, ctx.profile, ctx.projectId, ctx.lang);
      }
      return ctx.clientState;
    } finally {
      await persistTrace(trace);
    }
  }

  async function start({ userId, projectId, lang, login }) {
    const list = await loadQuestions(projectId);
    const profile = await profiles.get(userId, projectId);
    const language = readLang(lang);
    const packet = createPacket({
      type: 'open',
      clientId: userId,
      turn: turnNumber(profile),
      payload: {},
    });
    const ctx = {
      userId,
      projectId,
      lang: language,
      list,
      profile,
      profiles,
      questions,
      findProduct,
    };
    const state = await runPipeline({ packet, ctx });
    if (state?.done || !state?.question?.id) return state;
    await persistJournal({
      type: 'shown',
      projectId,
      userId,
      login,
      lang: language,
      questionId: state.question.id,
      reply: state.reply || '',
      question: state.question.text || '',
    });
    return state;
  }

  async function answer({ userId, projectId, body, lang, login }) {
    const language = readLang(lang);
    const list = await loadQuestions(projectId);
    let profile = await profiles.get(userId, projectId);

    if (!profile) {
      const started = await start({ userId, projectId, lang: language, login });
      profile = await profiles.get(userId, projectId);
      if (!profile) return started;
    }

    if (profile.done) return withScene(DONE_STATE, profile, projectId, language);

    let current = findQuestion(list, profile.currentQuestionId);
    if (!current) {
      if (profile.currentQuestionId) {
        await profiles.save({
          ...profile,
          currentQuestionId: null,
          done: true,
        });
        const saved = await profiles.get(userId, projectId);
        return withScene(DONE_STATE, saved, projectId, language);
      }
      const started = await start({ userId, projectId, lang: language, login });
      profile = await profiles.get(userId, projectId);
      current = findQuestion(list, profile?.currentQuestionId);
      if (!current) return started;
    }

    const packetType = body.type === 'form' ? 'answer' : 'text';
    const payload = packetType === 'answer'
      ? { questionId: body.questionId, form: body.form, value: body.value }
      : { text: body.text };
    const packet = createPacket({
      type: packetType,
      clientId: userId,
      turn: turnNumber(profile),
      payload,
    });
    const ctx = {
      userId,
      projectId,
      lang: language,
      body,
      list,
      profile,
      current,
      profiles,
      questions,
      findProduct,
    };
    const shown = shownFrom(current, language, turnFor(current, language));
    const state = await runPipeline({ packet, ctx });
    const understood = ctx.unresolved !== true;
    const lastAnswer = Array.isArray(ctx.profile?.answers) ? ctx.profile.answers[ctx.profile.answers.length - 1] : null;
    const nextShown = state?.done || !state?.question?.id
      ? null
      : shownFrom(ctx.current, language, state);
    await persistJournal({
      type: 'answer',
      projectId,
      userId,
      login,
      lang: language,
      shown,
      input: packetType === 'answer' ? 'button' : 'text',
      text: packetType === 'text' ? body.text : undefined,
      understood,
      answerId: understood ? (ctx.chosen?.id || null) : null,
      answerLabel: understood ? answerLabelFor(current, ctx.chosen?.id, language) : null,
      productId: understood ? (lastAnswer?.productId ?? null) : null,
      next: nextShown,
      done: state?.done === true,
    });
    return state;
  }

  async function restart({ userId, projectId, lang, login }) {
    await persistJournal({ type: 'restart', projectId, userId });
    await profiles.reset(userId, projectId);
    return start({ userId, projectId, lang, login });
  }

  return { start, answer, restart };
}

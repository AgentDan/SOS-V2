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

export function createDialogService({ profiles, questions, findProduct, turns }) {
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

  async function start({ userId, projectId, lang }) {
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
    return runPipeline({ packet, ctx });
  }

  async function answer({ userId, projectId, body, lang }) {
    const language = readLang(lang);
    const list = await loadQuestions(projectId);
    let profile = await profiles.get(userId, projectId);

    if (!profile) {
      const started = await start({ userId, projectId, lang: language });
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
      const started = await start({ userId, projectId, lang: language });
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
    return runPipeline({ packet, ctx });
  }

  async function restart({ userId, projectId, lang }) {
    await profiles.reset(userId, projectId);
    return start({ userId, projectId, lang });
  }

  return { start, answer, restart };
}

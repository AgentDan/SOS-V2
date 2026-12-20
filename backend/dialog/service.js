import { allTexts, pick, readLang } from '../i18n/texts.js';
import { buildScene } from '../scene/build-scene.js';
import { localizeQuestion } from './langs.js';

const UNSUPPORTED_FORMS = new Set(['slider', 'number']);
const CHOICE_FORMS = new Set(['buttons', 'catalog']);
const DONE_STATE = { reply: '', question: null, done: true };
const EMPTY_STATE = { reply: '', question: null, done: false };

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

function replyFor(question) {
  const hint = typeof question.hint === 'string' ? question.hint : '';
  return hint ? hint : (typeof question.text === 'string' ? question.text : '');
}

function toClientQuestion(question) {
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

function turnFor(question, lang) {
  const localized = localizeQuestion(question, lang);
  return {
    reply: replyFor(localized),
    question: toClientQuestion(localized),
    done: false,
  };
}

function findQuestion(questions, id) {
  if (!id) return null;
  return questions.find((question) => question.id === id) || null;
}

function firstQuestion(questions) {
  return questions[0] || null;
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function synonymParts(synonyms) {
  if (typeof synonyms !== 'string' || !synonyms.trim()) return [];
  return synonyms
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

function matchingAnswers(question, text) {
  const needle = normalizeText(text);
  if (!needle) return [];
  return (question.answers || []).filter((answer) => {
    if (allTexts(answer.label).some((label) => normalizeText(label) === needle)) return true;
    return allTexts(answer.synonyms).some((synonyms) => synonymParts(synonyms).includes(needle));
  });
}

function newProfile({ userId, projectId, currentQuestionId }) {
  const now = new Date().toISOString();
  return {
    userId,
    projectId,
    currentQuestionId: currentQuestionId || null,
    answers: [],
    done: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDialogService({ profiles, questions, findProduct }) {
  async function loadQuestions(projectId) {
    return questions.list(projectId);
  }

  async function sceneFor(userId, projectId, lang) {
    const profile = await profiles.get(userId, projectId);
    const built = buildScene(profile?.answers);
    const items = [];
    for (const item of built) {
      if (typeof findProduct !== 'function') continue;
      const product = await findProduct(projectId, item.productId);
      if (!product || !product.modelId) continue;
      items.push({
        key: item.key,
        productId: item.productId,
        sku: product.sku,
        name: pick(product.name, lang),
      });
    }
    return { items };
  }

  async function withScene(state, userId, projectId, lang) {
    return {
      ...state,
      scene: await sceneFor(userId, projectId, lang),
    };
  }

  async function start({ userId, projectId, lang }) {
    const list = await loadQuestions(projectId);
    const profile = await profiles.get(userId, projectId);
    const language = readLang(lang);

    if (profile) {
      if (profile.done) return withScene(DONE_STATE, userId, projectId, language);
      const current = findQuestion(list, profile.currentQuestionId);
      if (current) return withScene(turnFor(current, language), userId, projectId, language);
      if (profile.currentQuestionId) {
        await profiles.save({
          ...profile,
          currentQuestionId: null,
          done: true,
        });
        return withScene(DONE_STATE, userId, projectId, language);
      }
      const first = firstQuestion(list);
      if (!first) return withScene(EMPTY_STATE, userId, projectId, language);
      await profiles.save({
        ...profile,
        currentQuestionId: first.id,
        done: false,
      });
      return withScene(turnFor(first, language), userId, projectId, language);
    }

    const first = firstQuestion(list);
    if (!first) return withScene(EMPTY_STATE, userId, projectId, language);
    await profiles.save(newProfile({
      userId,
      projectId,
      currentQuestionId: first.id,
    }));
    return withScene(turnFor(first, language), userId, projectId, language);
  }

  async function productIdFor(projectId, answer) {
    if (answer.does !== 'model') return null;
    const chosenId = typeof answer.productId === 'string' ? answer.productId : '';
    if (!chosenId || typeof findProduct !== 'function') return null;
    const product = await findProduct(projectId, chosenId);
    if (!product || !product.modelId) return null;
    return chosenId;
  }

  async function applyAnswer(profile, list, answer, lang) {
    const current = findQuestion(list, profile.currentQuestionId);
    const nextId = answer.next === 'END' || !findQuestion(list, answer.next)
      ? null
      : answer.next;
    const done = nextId === null;
    const saved = await profiles.save({
      ...profile,
      answers: [
        ...(profile.answers || []),
        {
          questionId: current.id,
          answerId: answer.id,
          label: pick(answer.label, lang),
          at: new Date().toISOString(),
          productId: await productIdFor(profile.projectId, answer),
        },
      ],
      currentQuestionId: nextId,
      done,
    });
    if (done) return withScene(DONE_STATE, profile.userId, profile.projectId, lang);
    return withScene(turnFor(findQuestion(list, saved.currentQuestionId), lang), profile.userId, profile.projectId, lang);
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

    if (profile.done) return withScene(DONE_STATE, userId, projectId, language);

    let current = findQuestion(list, profile.currentQuestionId);
    if (!current) {
      if (profile.currentQuestionId) {
        await profiles.save({
          ...profile,
          currentQuestionId: null,
          done: true,
        });
        return withScene(DONE_STATE, userId, projectId, language);
      }
      const started = await start({ userId, projectId, lang: language });
      profile = await profiles.get(userId, projectId);
      current = findQuestion(list, profile?.currentQuestionId);
      if (!current) return started;
    }

    const state = turnFor(current, language);

    if (body.type === 'form') {
      if (body.questionId !== profile.currentQuestionId) {
        fail(409, state);
      }
      if (UNSUPPORTED_FORMS.has(current.answerForm) || !CHOICE_FORMS.has(current.answerForm)) {
        fail(400, { error: 'Эта форма ответа пока не поддерживается' });
      }
      const chosen = (current.answers || []).find((item) => item.id === body.value);
      if (!chosen) {
        fail(400, { error: 'Неизвестный ответ' });
      }
      return applyAnswer(profile, list, chosen, language);
    }

    const matches = matchingAnswers(current, body.text);
    if (matches.length !== 1) return withScene(state, userId, projectId, language);
    return applyAnswer(profile, list, matches[0], language);
  }

  async function restart({ userId, projectId, lang }) {
    await profiles.reset(userId, projectId);
    return start({ userId, projectId, lang });
  }

  return { start, answer, restart };
}

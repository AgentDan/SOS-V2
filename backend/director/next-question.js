export function findQuestion(questions, id) {
  if (!id) return null;
  return questions.find((question) => question.id === id) || null;
}

export function firstQuestion(questions) {
  return questions[0] || null;
}

export function newProfile({ userId, projectId, currentQuestionId }) {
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

async function advanceOpen(packet, ctx) {
  const { profiles, list, userId, projectId } = ctx;
  const profile = ctx.profile;

  if (profile) {
    if (profile.done) {
      ctx.outcome = 'done';
      return { ...packet, done: true, currentQuestionId: profile.currentQuestionId || null };
    }
    const current = findQuestion(list, profile.currentQuestionId);
    if (current) {
      ctx.current = current;
      ctx.outcome = 'question';
      return { ...packet, done: false, currentQuestionId: current.id };
    }
    if (profile.currentQuestionId) {
      ctx.profile = await profiles.save({
        ...profile,
        currentQuestionId: null,
        done: true,
      });
      ctx.outcome = 'done';
      return { ...packet, done: true, currentQuestionId: null };
    }
    const first = firstQuestion(list);
    if (!first) {
      ctx.outcome = 'empty';
      return { ...packet, done: false, currentQuestionId: null };
    }
    ctx.profile = await profiles.save({
      ...profile,
      currentQuestionId: first.id,
      done: false,
    });
    ctx.current = first;
    ctx.outcome = 'question';
    return { ...packet, done: false, currentQuestionId: first.id };
  }

  const first = firstQuestion(list);
  if (!first) {
    ctx.outcome = 'empty';
    return { ...packet, done: false, currentQuestionId: null };
  }
  ctx.profile = await profiles.save(newProfile({
    userId,
    projectId,
    currentQuestionId: first.id,
  }));
  ctx.current = first;
  ctx.outcome = 'question';
  return { ...packet, done: false, currentQuestionId: first.id };
}

async function advanceAnswer(packet, ctx) {
  const answer = ctx.chosen;
  const nextId = answer.next === 'END' || !findQuestion(ctx.list, answer.next)
    ? null
    : answer.next;
  const done = nextId === null;
  ctx.profile = await ctx.profiles.save({
    ...ctx.profile,
    currentQuestionId: nextId,
    done,
  });
  ctx.outcome = done ? 'done' : 'question';
  ctx.current = done ? null : findQuestion(ctx.list, ctx.profile.currentQuestionId);
  return {
    ...packet,
    currentQuestionId: nextId,
    done,
  };
}

export async function nextQuestion(packet, ctx) {
  if (packet.type === 'open') return advanceOpen(packet, ctx);
  return advanceAnswer(packet, ctx);
}

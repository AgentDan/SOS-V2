export async function runTurn({ steps, packet, ctx, trace }) {
  let current = packet;
  const list = Array.isArray(steps) ? steps : [];

  for (const step of list) {
    if (typeof step.when === 'function') {
      const allowed = await step.when(current, ctx);
      if (!allowed) continue;
    }

    const input = current;
    const started = Date.now();
    try {
      const next = await step.run(current, ctx);
      current = next === undefined ? current : next;
      trace?.addStep({
        id: step.id,
        block: step.block,
        file: step.file,
        ms: Date.now() - started,
        input,
        output: current,
      });
    } catch (err) {
      trace?.addStep({
        id: step.id,
        block: step.block,
        file: step.file,
        ms: Date.now() - started,
        input,
        output: current,
        error: err?.message || String(err),
      });
      trace?.markFailed();
      throw err;
    }
  }

  return current;
}

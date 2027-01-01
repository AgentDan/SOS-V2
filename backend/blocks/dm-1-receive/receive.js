export function receive(packet, ctx) {
  let chosen = null;
  if (packet.type === 'answer') {
    const value = packet.payload?.value;
    chosen = (ctx.current?.answers || []).find((item) => item.id === value) || null;
  } else if (packet.type === 'text') {
    const matches = Array.isArray(ctx.matches) ? ctx.matches : [];
    chosen = matches.length === 1 ? matches[0] : null;
  }

  if (!chosen) {
    ctx.unresolved = true;
    return packet;
  }

  ctx.chosen = chosen;
  return {
    ...packet,
    answerId: chosen.id,
  };
}

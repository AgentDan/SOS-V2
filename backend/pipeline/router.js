const TEXT_STEPS = ['1', '2A', '5', '6', '11', '12', '13'];
const ANSWER_STEPS = ['1', '5', '6', '11', '12', '13'];
const OPEN_STEPS = ['1', '11', '12', '13'];

export function router(packet) {
  if (packet?.type === 'text') return TEXT_STEPS.slice();
  if (packet?.type === 'answer') return ANSWER_STEPS.slice();
  if (packet?.type === 'open') return OPEN_STEPS.slice();
  throw new Error(`Unknown packet type: ${packet?.type}`);
}

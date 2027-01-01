const TEXT_STEPS = ['CL-1', 'AI-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6'];
const ANSWER_STEPS = ['CL-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6'];
const OPEN_STEPS = ['CL-1', 'SC-1', 'DM-5', 'DM-6'];

export function router(packet) {
  if (packet?.type === 'text') return TEXT_STEPS.slice();
  if (packet?.type === 'answer') return ANSWER_STEPS.slice();
  if (packet?.type === 'open') return OPEN_STEPS.slice();
  throw new Error(`Unknown packet type: ${packet?.type}`);
}

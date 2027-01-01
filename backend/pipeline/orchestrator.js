import * as cl1 from '../blocks/cl-1-entry/index.js';
import * as ai1 from '../blocks/ai-1-dictionary/index.js';
import * as ai2 from '../blocks/ai-2-choose/index.js';
import * as ai3 from '../blocks/ai-3-threshold/index.js';
import * as dm1 from '../blocks/dm-1-receive/index.js';
import * as dm2 from '../blocks/dm-2-remember/index.js';
import * as np1 from '../blocks/np-1-needs/index.js';
import * as dm3 from '../blocks/dm-3-decide/index.js';
import * as st1 from '../blocks/st-1-what/index.js';
import * as st2 from '../blocks/st-2-where/index.js';
import * as dm4 from '../blocks/dm-4-conflict/index.js';
import * as sc1 from '../blocks/sc-1-scene/index.js';
import * as dm5 from '../blocks/dm-5-next/index.js';
import * as dm6 from '../blocks/dm-6-response/index.js';

export const BLOCKS = [
  cl1,
  ai1,
  ai2,
  ai3,
  dm1,
  dm2,
  np1,
  dm3,
  st1,
  st2,
  dm4,
  sc1,
  dm5,
  dm6,
];

const STEPS_BY_TYPE = {
  text: ['CL-1', 'AI-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6'],
  answer: ['CL-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6'],
  open: ['CL-1', 'SC-1', 'DM-5', 'DM-6'],
};

export function router(packet) {
  const steps = STEPS_BY_TYPE[packet?.type];
  if (!steps) throw new Error(`Unknown packet type: ${packet?.type}`);
  return steps.slice();
}

export function stepsFor(packet) {
  const allowed = new Set(router(packet));
  return BLOCKS
    .filter((block) => allowed.has(block.code))
    .map((block) => ({
      id: block.code,
      block: block.title,
      file: block.file,
      when: block.when,
      run: block.run,
    }));
}

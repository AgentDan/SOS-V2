import * as cl1 from './cl-1-entry/index.js';
import * as ai1 from './ai-1-dictionary/index.js';
import * as ai2 from './ai-2-choose/index.js';
import * as ai3 from './ai-3-threshold/index.js';
import * as dm1 from './dm-1-receive/index.js';
import * as dm2 from './dm-2-remember/index.js';
import * as np1 from './np-1-needs/index.js';
import * as dm3 from './dm-3-decide/index.js';
import * as st1 from './st-1-what/index.js';
import * as st2 from './st-2-where/index.js';
import * as dm4 from './dm-4-conflict/index.js';
import * as sc1 from './sc-1-scene/index.js';
import * as dm5 from './dm-5-next/index.js';
import * as dm6 from './dm-6-response/index.js';
import { linksForBlock, HUB_LINKS } from './shared/links.js';
import { blockName } from './shared/phrases.js';

export { linksForBlock, HUB_LINKS };
export {
  copyNeeds,
  formatNeedLine,
  NeedRows,
  needErrors,
  needsForSave,
} from './dm-2-remember/index.js';

function asBlock(mod) {
  return {
    code: mod.code,
    title: mod.title,
    description: mod.description,
    inCode: mod.inCode,
    settings: mod.settings,
    settingsLinks: mod.settingsLinks,
    phrase: mod.phrase,
    diagramCaption: mod.diagramCaption,
    diagramTurnCaption: mod.diagramTurnCaption,
    boardCaption: mod.boardCaption,
    shortTitle: mod.shortTitle,
  };
}

export const HUB_BLOCKS = [
  cl1, ai1, ai2, ai3, dm1, dm2, np1, dm3, st1, st2, dm4, sc1, dm5, dm6,
].map(asBlock);

const BLOCK_BY_CODE = new Map(HUB_BLOCKS.map((block) => [block.code, block]));

export function hubBlockByCode(code) {
  return BLOCK_BY_CODE.get(code) || null;
}

export function isHubBlockCode(code) {
  return BLOCK_BY_CODE.has(code);
}

export function stepPhrase(step, { questions, turn } = {}) {
  if (!step) return { text: '', failed: false };
  if (step.error) {
    return { text: String(step.error), failed: true };
  }
  const block = hubBlockByCode(step.id);
  const built = typeof block?.phrase === 'function' ? block.phrase(step, questions, turn) : '';
  if (built) return { text: built, failed: false };
  return { text: blockName(step), failed: false };
}

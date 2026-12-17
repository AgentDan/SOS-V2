import { checkAi, getAi, saveAi } from '../api/ai.api.js';

export function useAi() {
  return {
    load: getAi,
    save: saveAi,
    check: checkAi,
  };
}

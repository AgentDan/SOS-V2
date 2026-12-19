import { checkAi, getAi, saveAi, tryPhrase } from '../api/ai.api.js';

export function useAi() {
  return {
    load: getAi,
    save: saveAi,
    check: checkAi,
    tryPhrase,
  };
}

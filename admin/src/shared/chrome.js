import { createContext, useContext } from 'react';

export const ChromeContext = createContext({
  hidePageTitle: false,
  setHidePageTitle: () => {},
  fitViewport: false,
  setFitViewport: () => {},
});

export function useChrome() {
  return useContext(ChromeContext);
}

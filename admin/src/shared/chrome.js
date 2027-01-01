import { createContext, useContext } from 'react';

export const ChromeContext = createContext({
  hidePageTitle: false,
  setHidePageTitle: () => {},
});

export function useChrome() {
  return useContext(ChromeContext);
}

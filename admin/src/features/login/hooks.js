import { loginRequest } from './api.js';

export function useLogin() {
  return {
    submit(credentials) {
      return loginRequest(credentials);
    },
  };
}

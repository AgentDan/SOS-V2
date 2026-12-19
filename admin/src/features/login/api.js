import { api } from '../../shared/api/client.js';

export function loginRequest({ login, password }) {
  return api('/api/auth/login', {
    method: 'POST',
    body: { login, password, app: 'admin' },
    skipAuthRedirect: true,
  });
}

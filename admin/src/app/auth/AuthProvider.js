import { api } from '../../shared/api/client.js';
import { canOpenAdmin, clearUser, getUser, setUser } from '../../shared/lib/session.js';

export function AuthProvider() {
  return {
    getUser,
    setUser,
    clearUser,
    canOpenAdmin,
    async loadCurrentUser() {
      const me = await api('/api/auth/me', { skipAuthRedirect: true });
      setUser(me);
      return me;
    },
    async logout() {
      try {
        await api('/api/auth/logout', { method: 'POST' });
      } catch {
        // Session may already be gone; still return to the login form.
      }
      clearUser();
    },
  };
}

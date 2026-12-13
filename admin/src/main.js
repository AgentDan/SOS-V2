import { api, setUnauthorizedHandler } from './api.js';
import { resolveAdminScreen } from './access.js';
import { canOpenAdmin, clearUser, getUser, setUser } from './session.js';
import { renderLogin } from './login.js';
import { renderHome } from './home.js';
import { renderCatalog } from './catalog.js';
import { renderDenied } from './denied.js';

const app = document.querySelector('#app');
let disposeShell = null;

function setHash(hash) {
  if (location.hash !== hash) {
    history.replaceState(null, '', `${location.pathname}${location.search}${hash}`);
  }
}

function cleanup() {
  if (typeof disposeShell === 'function') {
    disposeShell();
    disposeShell = null;
  }
}

function showLogin(message) {
  cleanup();
  clearUser();
  app.className = 'app-login';
  setHash('#/login');
  renderLogin(app, {
    message,
    onSuccess: async ({ login, password }) => {
      const user = await api('/api/auth/login', {
        method: 'POST',
        body: { login, password },
        skipAuthRedirect: true,
      });
      setUser(user);
      if (canOpenAdmin(user)) setHash('#/home');
      renderCurrent();
      return user;
    },
  });
}

async function logout() {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {
    // Session may already be gone; still return to the login form.
  }
  showLogin();
}

function renderCurrent() {
  cleanup();
  const user = getUser();
  const view = resolveAdminScreen(user, location.hash);

  if (view.screen === 'login') {
    if (user) clearUser();
    app.className = 'app-login';
    if (location.hash && location.hash !== '#/login') setHash('#/login');
    renderLogin(app, {
      onSuccess: async ({ login, password }) => {
        const next = await api('/api/auth/login', {
          method: 'POST',
          body: { login, password },
          skipAuthRedirect: true,
        });
        setUser(next);
        if (canOpenAdmin(next)) setHash('#/home');
        renderCurrent();
        return next;
      },
    });
    return;
  }

  if (view.screen === 'denied') {
    app.className = 'app-denied';
    renderDenied(app, { onLogout: logout });
    return;
  }

  app.className = 'app-admin';
  if (view.screen === 'catalog') {
    setHash('#/catalog');
    disposeShell = renderCatalog(app, { user, onLogout: logout });
    return;
  }

  setHash('#/home');
  disposeShell = renderHome(app, { user, onLogout: logout });
}

setUnauthorizedHandler(() => {
  showLogin('Sign in is required.');
});

window.addEventListener('hashchange', () => {
  renderCurrent();
});

async function boot() {
  try {
    const me = await api('/api/auth/me', { skipAuthRedirect: true });
    setUser(me);
    renderCurrent();
  } catch {
    showLogin();
  }
}

boot();

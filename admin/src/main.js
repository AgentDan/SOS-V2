import { api, setUnauthorizedHandler } from './api.js';
import { canOpenAdmin, clearUser, getUser, setUser } from './session.js';
import { renderLogin } from './login.js';
import { renderAdmin } from './admin.js';

const app = document.querySelector('#app');

function roomUrl() {
  const clientDevPort = String(import.meta.env.VITE_DEV_PORT || '5173');
  const adminDevPort = String(import.meta.env.VITE_ADMIN_PORT || '5174');
  if (location.port === adminDevPort) {
    return `${location.protocol}//${location.hostname}:${clientDevPort}/`;
  }
  return '/';
}

function goToRoom() {
  location.href = roomUrl();
}

function showLogin(message) {
  clearUser();
  app.className = 'app-login';
  renderLogin(app, {
    onSuccess: async ({ login, password }) => {
      const user = await api('/api/auth/login', {
        method: 'POST',
        body: { login, password },
        skipAuthRedirect: true,
      });
      setUser(user);
      await showAdmin();
      return user;
    },
  });
  if (message) {
    const errorEl = app.querySelector('#login-error');
    if (errorEl) {
      errorEl.hidden = false;
      errorEl.textContent = message;
    }
  }
}

function showDenied() {
  const user = getUser();
  app.className = 'app-admin';
  app.innerHTML = `
    <div class="admin-screen">
      <header class="admin-header">
        <h1>Админка</h1>
        <div class="admin-header-actions">
          <button type="button" class="button-secondary" id="admin-back">Назад в комнату</button>
          <button type="button" class="button-secondary" id="admin-logout">Выйти</button>
        </div>
      </header>
      <section class="panel">
        <h2>Недостаточно прав</h2>
        <p class="auth-lead">${user ? `Учётная запись ${user.login} не может открыть админку.` : 'Админка доступна только разработчику.'}</p>
      </section>
    </div>
  `;
  app.querySelector('#admin-back').addEventListener('click', goToRoom);
  app.querySelector('#admin-logout').addEventListener('click', logout);
}

async function logout() {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {
    // Session may already be gone; still return to the login form.
  }
  showLogin();
}

async function showAdmin() {
  if (!canOpenAdmin()) {
    showDenied();
    return;
  }
  app.className = 'app-admin';
  app.innerHTML = '';
  const host = document.createElement('div');
  host.id = 'admin-root';
  app.appendChild(host);
  await renderAdmin(host, {
    onBack: goToRoom,
    onLogout: logout,
  });
}

setUnauthorizedHandler(() => {
  showLogin('Требуется вход');
});

async function boot() {
  try {
    const me = await api('/api/auth/me', { skipAuthRedirect: true });
    setUser(me);
    await showAdmin();
  } catch {
    showLogin();
  }
}

boot();

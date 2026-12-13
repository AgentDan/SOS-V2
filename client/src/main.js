import { startScene } from './scene/scene.js';
import { api, setUnauthorizedHandler } from './api/client.js';
import { canOpenAdmin, clearUser, getUser, setUser } from './session/session.js';
import { renderLogin } from './auth/login.js';
import { renderAdmin } from './admin/admin.js';

const app = document.querySelector('#app');

let sceneStarted = false;
let roomHost = null;

function isAdminHash() {
  return location.hash === '#/admin';
}

function showLogin(message) {
  sceneStarted = false;
  roomHost = null;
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
      showWorkspace();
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

function ensureRoom() {
  if (!roomHost) {
    roomHost = document.createElement('div');
    roomHost.id = 'room';
    app.appendChild(roomHost);
  }
  if (!sceneStarted) {
    startScene(roomHost);
    sceneStarted = true;
  }
  roomHost.hidden = false;
}

function renderToolbar() {
  const user = getUser();
  const bar = document.createElement('div');
  bar.className = 'workspace-bar';
  bar.innerHTML = `
    <span class="workspace-user">${user ? user.login : ''}</span>
    <div class="workspace-actions">
      ${canOpenAdmin(user) ? '<button type="button" id="open-admin">Админка</button>' : ''}
      <button type="button" class="button-secondary" id="logout-btn">Выйти</button>
    </div>
  `;
  const adminBtn = bar.querySelector('#open-admin');
  if (adminBtn) {
    adminBtn.addEventListener('click', () => {
      location.hash = '#/admin';
    });
  }
  bar.querySelector('#logout-btn').addEventListener('click', async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // Session may already be gone; still return to the login form.
    }
    if (location.hash) location.hash = '';
    showLogin();
  });
  return bar;
}

async function showAdmin() {
  const user = getUser();
  if (!canOpenAdmin(user)) {
    if (location.hash) location.hash = '';
    showRoom();
    return;
  }
  app.className = 'app-admin';
  app.innerHTML = '';
  sceneStarted = false;
  roomHost = null;
  const host = document.createElement('div');
  host.id = 'admin-root';
  app.appendChild(host);
  await renderAdmin(host, {
    onBack: () => {
      location.hash = '';
    },
  });
}

function showRoom() {
  app.className = 'app-room';
  app.innerHTML = '';
  sceneStarted = false;
  roomHost = null;
  app.appendChild(renderToolbar());
  ensureRoom();
}

function showWorkspace() {
  if (isAdminHash() && canOpenAdmin()) {
    showAdmin();
    return;
  }
  if (isAdminHash() && !canOpenAdmin()) {
    history.replaceState(null, '', `${location.pathname}${location.search}`);
  }
  showRoom();
}

setUnauthorizedHandler(() => {
  showLogin('Требуется вход');
});

window.addEventListener('hashchange', () => {
  if (!getUser()) return;
  showWorkspace();
});

async function boot() {
  try {
    const me = await api('/api/auth/me', { skipAuthRedirect: true });
    setUser(me);
    showWorkspace();
  } catch {
    showLogin();
  }
}

boot();

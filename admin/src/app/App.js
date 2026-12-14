import { setUnauthorizedHandler } from '../shared/api/client.js';
import { canOpenAdmin, clearUser, getUser, setUser } from '../shared/lib/session.js';
import { resolveAdminScreen } from './auth/access.js';
import { AuthProvider } from './auth/AuthProvider.js';
import { RequireAuth } from './auth/RequireAuth.js';
import { RequireRole } from './auth/RequireRole.js';
import { renderAppShell } from './layout/AppShell.js';
import { sectionById } from './sections.js';
import { breadcrumbFor, loadDenied, loadLogin, loadSection, loadSectionIcons } from './router.js';

export function startApp(app) {
  const auth = AuthProvider();
  let disposeShell = null;
  let iconsPromise = null;

  function setHash(hash) {
    if (location.hash !== hash) {
      history.replaceState(null, '', `${location.pathname}${location.search}${hash}`);
    }
  }

  function cleanup() {
    if (typeof disposeShell === 'function') {
      disposeShell();
      disposeShell = null;
    } else if (disposeShell && typeof disposeShell.then === 'function') {
      disposeShell.then((dispose) => {
        if (typeof dispose === 'function') dispose();
      });
      disposeShell = null;
    }
  }

  async function showLogin(message) {
    cleanup();
    clearUser();
    app.className = 'app-login';
    setHash('#/login');
    const { page } = await loadLogin();
    page.renderLogin(app, {
      message,
      onSuccess: async (user) => {
        setUser(user);
        if (canOpenAdmin(user)) setHash('#/home');
        await renderCurrent();
        return user;
      },
    });
  }

  async function logout() {
    await auth.logout();
    await showLogin();
  }

  async function renderCurrent() {
    cleanup();
    const user = getUser();
    const view = resolveAdminScreen(user, location.hash);

    if (view.screen === 'login' || !RequireAuth(user)) {
      if (user) clearUser();
      app.className = 'app-login';
      if (location.hash && location.hash !== '#/login') setHash('#/login');
      const { page } = await loadLogin();
      page.renderLogin(app, {
        onSuccess: async (next) => {
          setUser(next);
          if (canOpenAdmin(next)) setHash('#/home');
          await renderCurrent();
          return next;
        },
      });
      return;
    }

    if (view.screen === 'denied' || !RequireRole(user, view.page === 'denied' ? null : view.page)) {
      app.className = 'app-denied';
      const denied = await loadDenied();
      denied.renderDenied(app, { onLogout: logout });
      return;
    }

    app.className = 'app-admin';
    const requestedId =
      view.page === 'catalog' || view.page === 'home' || view.page === 'users' || view.page === 'projects'
        ? view.page
        : 'home';
    const loaded = await loadSection(requestedId);
    const section = loaded?.section;
    const pageId = section?.id || 'home';
    if (pageId === 'projects') {
      if (!location.hash.startsWith('#/projects')) setHash('#/projects');
    } else if (section?.path) setHash(section.path);
    else setHash('#/home');

    if (!iconsPromise) iconsPromise = loadSectionIcons();
    const icons = await iconsPromise;
    const content =
      pageId === 'users'
        ? '<div id="users-root"></div>'
        : pageId === 'projects'
          ? '<div id="projects-root"></div>'
          : pageId === 'catalog'
          ? loaded.page.renderCatalog()
          : loaded.page.renderHome();

    const disposeTopbar = renderAppShell(app, {
      user,
      page: pageId,
      breadcrumb: breadcrumbFor(section),
      content,
      onLogout: logout,
      icons,
    });

    let disposePage = null;
    if (pageId === 'users' && typeof loaded.page.mountUsers === 'function') {
      disposePage = loaded.page.mountUsers(app.querySelector('#users-root'));
    }
    if (pageId === 'projects' && typeof loaded.page.mountProjectWorkspace === 'function') {
      disposePage = loaded.page.mountProjectWorkspace(app.querySelector('#projects-root'), {
        user,
        onLogout: logout,
        usersPath: sectionById('users')?.path || '',
      });
    }

    disposeShell = () => {
      if (typeof disposePage === 'function') disposePage();
      if (typeof disposeTopbar === 'function') disposeTopbar();
      else if (disposeTopbar && typeof disposeTopbar.then === 'function') {
        disposeTopbar.then((dispose) => {
          if (typeof dispose === 'function') dispose();
        });
      }
    };
  }

  setUnauthorizedHandler(() => {
    showLogin('Sign in is required.');
  });

  window.addEventListener('hashchange', () => {
    renderCurrent();
  });

  async function boot() {
    try {
      await auth.loadCurrentUser();
      await renderCurrent();
    } catch {
      await showLogin();
    }
  }

  boot();
}

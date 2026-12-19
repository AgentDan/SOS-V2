import { useEffect, useState } from 'react';
import { setUnauthorizedHandler } from '../shared/api/client.js';
import { canOpenAdmin, clearUser, getUser, setUser } from '../shared/lib/session.js';
import { resolveAdminScreen, SECTION_DENIED_MESSAGE } from './auth/access.js';
import { AuthProvider } from './auth/AuthProvider.js';
import { RequireAuth } from './auth/RequireAuth.js';
import { RequireRole } from './auth/RequireRole.js';
import { AppShell } from './layout/AppShell.jsx';
import { sectionById } from './sections.js';
import { loadDenied, loadLogin, loadSection, loadSectionIcons } from './router.js';

function replaceHash(next) {
  if (location.hash !== next) {
    history.replaceState(null, '', `${location.pathname}${location.search}${next}`);
  }
}

export function App() {
  const auth = AuthProvider();
  const [user, setUserState] = useState(() => getUser());
  const [hash, setHash] = useState(() => location.hash);
  const [ready, setReady] = useState(false);
  const [loginMessage, setLoginMessage] = useState('');
  const [pageModule, setPageModule] = useState(null);
  const [icons, setIcons] = useState({});

  useEffect(() => {
    const onHash = () => setHash(location.hash);
    window.addEventListener('hashchange', onHash);
    setUnauthorizedHandler(() => {
      clearUser();
      setUserState(null);
      setLoginMessage('Sign in is required.');
      replaceHash('#/login');
      setHash('#/login');
    });
    auth
      .loadCurrentUser()
      .then((me) => {
        setUserState(me);
        setReady(true);
      })
      .catch(() => {
        clearUser();
        setUserState(null);
        setReady(true);
      });
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const view = resolveAdminScreen(user, hash);
  const needsLogin = !ready || view.screen === 'login' || !RequireAuth(user);
  const denied = ready && !needsLogin && view.screen === 'denied';
  const sectionDenied =
    ready &&
    !needsLogin &&
    !denied &&
    (view.screen === 'section-denied' || !RequireRole(user, view.page === 'denied' ? null : view.page));

  useEffect(() => {
    const root = document.querySelector('#app');
    if (!root) return;
    if (!ready) root.className = 'app-login';
    else if (needsLogin) root.className = 'app-login';
    else if (denied) root.className = 'app-denied';
    else root.className = 'app-admin';
  }, [ready, needsLogin, denied, sectionDenied]);

  useEffect(() => {
    if (!ready || needsLogin) {
      if (ready && user) {
        clearUser();
        setUserState(null);
      }
      if (ready && location.hash && location.hash !== '#/login') {
        replaceHash('#/login');
        setHash('#/login');
      }
      return;
    }
    if (denied || sectionDenied) return;

    const requestedId = sectionById(view.page)?.id || 'home';
    const section = sectionById(requestedId);
    const pageId = section?.id || 'home';
    if (pageId === 'projects') {
      if (!location.hash.startsWith('#/projects')) {
        replaceHash('#/projects');
        setHash('#/projects');
      }
    } else if (section?.path) {
      replaceHash(section.path);
      if (location.hash !== section.path) setHash(section.path);
      else if (hash !== section.path) setHash(section.path);
    } else {
      replaceHash('#/home');
      setHash('#/home');
    }
  }, [ready, needsLogin, denied, sectionDenied, view.page, hash, user]);

  useEffect(() => {
    if (!ready || needsLogin || denied) {
      setPageModule(null);
      return undefined;
    }
    let alive = true;
    if (!sectionDenied) {
      const requestedId = sectionById(view.page)?.id || 'home';
      loadSection(requestedId).then((loaded) => {
        if (alive) setPageModule(loaded);
      });
    } else {
      setPageModule(null);
    }
    loadSectionIcons().then((next) => {
      if (alive) setIcons(next);
    });
    return () => {
      alive = false;
    };
  }, [ready, needsLogin, denied, sectionDenied, view.page]);

  async function logout() {
    await auth.logout();
    setUserState(null);
    setLoginMessage('');
    replaceHash('#/login');
    setHash('#/login');
  }

  if (!ready) return null;

  if (needsLogin) {
    const LoginPage = pageModule?.page?.LoginPage;
    return (
      <LoginGate
        message={loginMessage}
        onSuccess={async (next) => {
          const me = canOpenAdmin(next) ? await auth.loadCurrentUser() : next;
          setUser(me);
          setUserState(me);
          setLoginMessage('');
          if (canOpenAdmin(me)) {
            replaceHash('#/home');
            setHash('#/home');
          } else {
            setHash(location.hash);
          }
          return me;
        }}
      />
    );
  }

  if (denied) {
    return <DeniedGate onLogout={logout} />;
  }

  if (sectionDenied) {
    return (
      <AppShell user={user} page={view.page} onLogout={logout} icons={icons}>
        <p className="m-0 text-muted">{view.message || SECTION_DENIED_MESSAGE}</p>
      </AppShell>
    );
  }

  const Page = pageModule?.page?.Page;
  const section = pageModule?.section;
  const pageId = section?.id || 'home';
  if (!Page) return null;

  return (
    <AppShell user={user} page={pageId} onLogout={logout} icons={icons}>
      <Page />
    </AppShell>
  );
}

function LoginGate({ message, onSuccess }) {
  const [Page, setPage] = useState(null);
  useEffect(() => {
    let alive = true;
    loadLogin().then((loaded) => {
      if (alive) setPage(() => loaded.page.LoginPage);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!Page) return null;
  return <Page message={message} onSuccess={onSuccess} />;
}

function DeniedGate({ onLogout }) {
  const [Page, setPage] = useState(null);
  useEffect(() => {
    let alive = true;
    loadDenied().then((loaded) => {
      if (alive) setPage(() => loaded.DeniedPage || loaded.page?.DeniedPage);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!Page) return null;
  return <Page onLogout={onLogout} />;
}

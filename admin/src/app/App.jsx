import { useEffect, useState } from 'react';
import { setUnauthorizedHandler } from '../shared/api/client.js';
import { clearUser, getUser, setUser } from '../shared/lib/session.js';
import { resolveAdminScreen, SECTION_DENIED_MESSAGE } from './auth/access.js';
import { AuthProvider } from './auth/AuthProvider.js';
import { RequireAuth } from './auth/RequireAuth.js';
import { RequireRole } from './auth/RequireRole.js';
import { AppShell } from './layout/AppShell.jsx';
import { sectionById } from './sections.js';
import { loadDenied, loadSection, loadSectionIcons } from './router.js';

function replaceHash(next) {
  if (location.hash !== next) {
    history.replaceState(null, '', `${location.pathname}${location.search}${next}`);
  }
}

function goToClientSignIn() {
  location.replace('/');
}

export function App() {
  const auth = AuthProvider();
  const [user, setUserState] = useState(() => getUser());
  const [hash, setHash] = useState(() => location.hash);
  const [ready, setReady] = useState(false);
  const [pageModule, setPageModule] = useState(null);
  const [icons, setIcons] = useState({});

  useEffect(() => {
    const onHash = () => setHash(location.hash);
    window.addEventListener('hashchange', onHash);
    setUnauthorizedHandler(() => {
      clearUser();
      setUserState(null);
      goToClientSignIn();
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
  const needsSignIn = !ready || view.screen === 'signin' || !RequireAuth(user);
  const denied = ready && !needsSignIn && view.screen === 'denied';
  const sectionDenied =
    ready &&
    !needsSignIn &&
    !denied &&
    (view.screen === 'section-denied' || !RequireRole(user, view.page === 'denied' ? null : view.page));

  useEffect(() => {
    const root = document.querySelector('#app');
    if (!root) return;
    if (!ready || needsSignIn) root.className = '';
    else if (denied) root.className = 'app-denied';
    else root.className = 'app-admin';
  }, [ready, needsSignIn, denied, sectionDenied]);

  useEffect(() => {
    if (!ready) return;
    if (needsSignIn) {
      if (user) {
        clearUser();
        setUserState(null);
      }
      goToClientSignIn();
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
  }, [ready, needsSignIn, denied, sectionDenied, view.page, hash, user]);

  useEffect(() => {
    if (!ready || needsSignIn || denied) {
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
  }, [ready, needsSignIn, denied, sectionDenied, view.page]);

  async function logout() {
    await auth.logout();
    setUserState(null);
    goToClientSignIn();
  }

  if (!ready || needsSignIn) return null;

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

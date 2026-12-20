import { useEffect, useRef, useState } from 'react';
import { api, setUnauthorizedHandler } from './api/client.js';
import { clearUser, getUser, setUser } from './session/session.js';
import { startScene } from './scene/scene.js';
import { createSceneBridge } from './scene/items.js';
import { Landing } from './landing/Landing.jsx';
import { ClientScreen } from './screen/ClientScreen.jsx';

export function App() {
  const [user, setUserState] = useState(() => getUser());
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');
  const roomRef = useRef(null);
  const started = useRef(false);
  const sceneBridge = useRef(null);
  if (!sceneBridge.current) sceneBridge.current = createSceneBridge();

  useEffect(() => {
    setUnauthorizedHandler(() => {
      started.current = false;
      sceneBridge.current.set([]);
      clearUser();
      setUserState(null);
      setMessage('sessionExpired');
    });
    api('/api/auth/me', { skipAuthRedirect: true })
      .then((me) => {
        if (me?.role !== 'client') {
          clearUser();
          setUserState(null);
          setReady(true);
          return;
        }
        setUser(me);
        setUserState(me);
        setReady(true);
      })
      .catch(() => {
        clearUser();
        setUserState(null);
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!user) {
      started.current = false;
      return;
    }
    if (!roomRef.current || started.current) return;
    startScene(roomRef.current, sceneBridge.current).catch(() => {});
    started.current = true;
  }, [user]);

  if (!ready) return null;
  if (!user) return <Landing message={message} onSuccess={async ({ login, password }) => {
    const next = await api('/api/auth/login', {
      method: 'POST',
      body: { login, password, app: 'client' },
      skipAuthRedirect: true,
    });
    setUser(next);
    setUserState(next);
    setMessage('');
    return next;
  }} />;

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // Session may already be gone.
    }
    if (location.hash) location.hash = '';
    started.current = false;
    sceneBridge.current.set([]);
    clearUser();
    setUserState(null);
  }

  return (
    <div className="fixed inset-0 bg-[#e7eef3] text-[#24313a]">
      <div ref={roomRef} className="absolute inset-0" />
      <ClientScreen
        user={user}
        onLogout={logout}
        onScene={(items) => sceneBridge.current.set(items)}
      />
    </div>
  );
}

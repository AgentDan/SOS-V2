import { useEffect, useRef, useState } from 'react';
import { api, setUnauthorizedHandler } from './api/client.js';
import { canOpenAdmin, clearUser, getUser, setUser } from './session/session.js';
import { startScene } from './scene/scene.js';
import { Landing } from './landing/Landing.jsx';

export function App() {
  const [user, setUserState] = useState(() => getUser());
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');
  const roomRef = useRef(null);
  const started = useRef(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      started.current = false;
      clearUser();
      setUserState(null);
      setMessage('sessionExpired');
    });
    api('/api/auth/me', { skipAuthRedirect: true })
      .then((me) => {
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
    if (location.hash === '#/admin') {
      if (canOpenAdmin(user)) {
        location.replace('/admin/');
        return;
      }
      history.replaceState(null, '', `${location.pathname}${location.search}`);
    }
    if (!roomRef.current || started.current) return;
    startScene(roomRef.current);
    started.current = true;
  }, [user]);

  if (!ready) return null;
  if (!user) return <Landing message={message} onSuccess={async ({ login, password }) => {
    const next = await api('/api/auth/login', {
      method: 'POST',
      body: { login, password },
      skipAuthRedirect: true,
    });
    setUser(next);
    setUserState(next);
    setMessage('');
    return next;
  }} />;

  return (
    <div className="fixed inset-0 bg-[#e7eef3] text-[#24313a]">
      <div ref={roomRef} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-3">
        <span className="pointer-events-auto rounded-full border border-[#d3dee6] bg-white/80 px-3 py-2 text-sm text-[#3d4d58]">{user.login}</span>
        <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
          {canOpenAdmin(user) ? (
            <button type="button" className="cursor-pointer rounded-[10px] bg-[#4d6b7c] px-3.5 py-2.5 text-[#f7fbfc]" onClick={() => { location.href = '/admin/'; }}>
              Админка
            </button>
          ) : null}
          <button
            type="button"
            className="cursor-pointer rounded-[10px] border border-[#c5d3dc] bg-[#e7eef3] px-3.5 py-2.5 text-[#2d4250]"
            onClick={async () => {
              try {
                await api('/api/auth/logout', { method: 'POST' });
              } catch {
                // Session may already be gone.
              }
              if (location.hash) location.hash = '';
              started.current = false;
              clearUser();
              setUserState(null);
            }}
          >
            Выйти
          </button>
        </div>
      </div>
    </div>
  );
}

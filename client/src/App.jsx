import { useEffect, useRef, useState } from 'react';
import { api, setUnauthorizedHandler } from './api/client.js';
import { canOpenAdmin, clearUser, getUser, setUser } from './session/session.js';
import { startScene } from './scene/scene.js';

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
      setMessage('Требуется вход');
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
  if (!user) return <Login message={message} onSuccess={async ({ login, password }) => {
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

function Login({ message, onSuccess }) {
  const loginRef = useRef(null);
  const [error, setError] = useState(message || '');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    loginRef.current?.focus();
  }, []);

  useEffect(() => {
    if (message) setError(message);
  }, [message]);

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    const form = event.currentTarget;
    setPending(true);
    try {
      await onSuccess({ login: form.login.value, password: form.password.value });
    } catch (err) {
      setError(err.message || 'Неверный логин или пароль');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-[radial-gradient(circle_at_top,#f4f8fb_0%,#e7eef3_55%,#dce6ed_100%)] px-4 py-6">
      <form className="flex w-full max-w-[380px] flex-col gap-3.5 rounded-2xl border border-[#d3dee6] bg-white/90 p-6 shadow-[0_10px_30px_rgba(48,72,88,0.08)]" noValidate onSubmit={onSubmit}>
        <h1 className="m-0 text-[1.6rem] font-semibold">Вход</h1>
        <p className="m-0 text-[#5d6d78]">Войдите, чтобы открыть комнату.</p>
        <label className="flex flex-col gap-1.5 text-[0.95rem] text-[#3d4d58]">
          <span>Логин</span>
          <input ref={loginRef} name="login" type="text" autoComplete="username" required className="rounded-[10px] border border-[#c5d3dc] bg-[#f8fbfc] px-3 py-2.5" />
        </label>
        <label className="flex flex-col gap-1.5 text-[0.95rem] text-[#3d4d58]">
          <span>Пароль</span>
          <input name="password" type="password" autoComplete="current-password" required className="rounded-[10px] border border-[#c5d3dc] bg-[#f8fbfc] px-3 py-2.5" />
        </label>
        {error ? <p className="m-0 text-[0.92rem] text-[#9a3d3d]" role="alert">{error}</p> : null}
        <button type="submit" disabled={pending} className="cursor-pointer rounded-[10px] bg-[#4d6b7c] px-3.5 py-2.5 text-[#f7fbfc] disabled:cursor-default disabled:opacity-65">
          Войти
        </button>
      </form>
    </div>
  );
}

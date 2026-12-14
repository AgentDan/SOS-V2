import { useEffect, useRef, useState } from 'react';
import { useLogin } from '../hooks.js';

export function LoginPage({ onSuccess, message }) {
  const loginAction = useLogin();
  const loginRef = useRef(null);
  const passwordRef = useRef(null);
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
    const login = form.login.value.trim();
    const password = form.password.value;
    if (!login || !password) {
      setError('Enter login and password.');
      return;
    }
    setPending(true);
    try {
      const user = await loginAction.submit({ login, password });
      await onSuccess(user);
    } catch (err) {
      setError(err.message || 'Wrong login or password. After 5 mistakes, login locks for 10 minutes.');
      passwordRef.current?.focus();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="flex min-h-60 flex-col bg-charcoal px-6 py-6 text-white lg:min-h-screen lg:px-11 lg:py-9" aria-label="SOS">
        <div className="inline-flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-[9px] bg-orange font-display text-[15px] font-bold">S</span>
          <span className="font-display text-[15px] font-bold tracking-wide">SOS</span>
        </div>
        <div className="my-7 max-w-[460px] lg:my-auto">
          <h1 className="mb-4 font-display text-[32px] leading-tight font-bold tracking-tight lg:text-5xl">
            SOS.
            <br />
            Exactly yours.
          </h1>
          <p className="m-0 max-w-[340px] text-base leading-normal text-[#c4beb2]">
            A workplace built for you: through conversation, not a catalog.
          </p>
        </div>
        <p className="m-0 text-[13px] text-[#c4beb2]">Only for registered users</p>
      </section>
      <main className="flex items-center justify-center bg-cream px-6 py-10">
        <form className="flex w-full max-w-[380px] flex-col gap-3.5" noValidate onSubmit={onSubmit}>
          <h2 className="m-0 font-display text-[28px] font-bold tracking-tight">Log in</h2>
          <p className="m-0 -mt-1.5 text-[13px] text-muted">Login and password are issued by the administrator</p>
          {error ? (
            <p className="relative m-0 rounded-[10px] bg-danger-soft py-2.5 pr-3 pl-8 text-[13px] text-danger" role="alert">
              <span className="absolute top-2.5 left-3 inline-flex size-4 items-center justify-center rounded-full border border-danger text-[11px] leading-none font-semibold">!</span>
              {error}
            </p>
          ) : null}
          <label className="flex flex-col gap-1.5 text-[13px] font-medium" htmlFor="login-login">
            <span>Login</span>
            <input ref={loginRef} id="login-login" name="login" type="text" autoComplete="username" required className="h-11 rounded-[10px] border border-line-strong bg-white px-3" />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium" htmlFor="login-password">
            <span>Password</span>
            <input
              ref={passwordRef}
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={`h-11 rounded-[10px] bg-white px-3 ${error ? 'border-2 border-danger' : 'border border-line-strong'}`}
              aria-invalid={error ? 'true' : 'false'}
            />
          </label>
          <button type="submit" disabled={pending} className="h-11 cursor-pointer rounded-[10px] bg-ember font-semibold text-white disabled:cursor-default disabled:opacity-70">
            Sign in
          </button>
          <p className="m-0 text-[13px] text-muted">Forgot your password? Ask the administrator to set a new one.</p>
        </form>
      </main>
    </div>
  );
}

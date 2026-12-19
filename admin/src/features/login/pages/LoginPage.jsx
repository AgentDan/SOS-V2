import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { Logo } from '../../../shared/ui/Logo.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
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
        <Logo withWord />
        <div className="my-7 max-w-[460px] lg:my-auto">
          <h1 className="mb-4 font-display text-3xl leading-tight font-semibold tracking-tight lg:text-5xl">
            SOS.
            <br />
            Exactly yours.
          </h1>
          <p className="m-0 max-w-[340px] text-base leading-normal text-rail-muted">
            A workplace built for you: through conversation, not a catalog.
          </p>
        </div>
        <p className="m-0 text-ui text-rail-muted">Only for registered users</p>
      </section>
      <main className="flex items-center justify-center bg-cream px-6 py-10">
        <form className="flex w-full max-w-[380px] flex-col gap-3.5" noValidate onSubmit={onSubmit}>
          <h2 className="m-0 font-display text-2xl font-semibold tracking-tight">Log in</h2>
          <p className="m-0 -mt-1.5 text-ui text-muted">Login and password are issued by the administrator</p>
          {error ? (
            <p className="relative m-0 rounded-ctl bg-danger-soft py-2.5 pr-3 pl-8 text-ui text-danger" role="alert">
              <span className="absolute top-2.5 left-3 inline-flex size-4 items-center justify-center rounded-full border border-danger text-cap leading-none font-semibold">!</span>
              {error}
            </p>
          ) : null}
          <Field id="login-login" label="Login">
            <TextInput ref={loginRef} id="login-login" name="login" type="text" autoComplete="username" required size="lg" />
          </Field>
          <Field id="login-password" label="Password">
            <TextInput
              ref={passwordRef}
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              size="lg"
              invalid={Boolean(error)}
            />
          </Field>
          <Button type="submit" size="lg" disabled={pending} className="w-full">
            Sign in
          </Button>
          <p className="m-0 text-ui text-muted">Forgot your password? Ask the administrator to set a new one.</p>
        </form>
      </main>
    </div>
  );
}

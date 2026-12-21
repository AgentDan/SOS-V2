import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button.jsx';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled])';

export function SignInDialog({ copy, initialError, onClose, onSuccess, returnFocusRef }) {
  const dialogRef = useRef(null);
  const loginRef = useRef(null);
  const [error, setError] = useState(initialError || '');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    loginRef.current?.focus();
  }, []);

  useEffect(() => {
    setError(initialError || '');
  }, [initialError]);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const nodes = [...dialogRef.current.querySelectorAll(FOCUSABLE)];
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!dialogRef.current.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  function close() {
    onClose();
    returnFocusRef.current?.focus();
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    const form = event.currentTarget;
    setPending(true);
    try {
      await onSuccess({ login: form.login.value, password: form.password.value });
    } catch (err) {
      setError(err.message || copy.wrongCredentials);
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className="landing-veil"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        className="landing-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="landing-dialog-title"
      >
        <button type="button" className="ui-icon-btn landing-dialog-close" aria-label={copy.close} onClick={close}>
          ×
        </button>
        <h2 id="landing-dialog-title" className="landing-dialog-title">
          {copy.dialogTitle}
        </h2>
        <form className="landing-dialog-form" noValidate onSubmit={onSubmit}>
          <label className="landing-field">
            <span>{copy.loginLabel}</span>
            <input
              ref={loginRef}
              className="ui-field ui-field-lg"
              name="login"
              type="text"
              autoComplete="username"
              required
            />
          </label>
          <label className="landing-field">
            <span>{copy.passwordLabel}</span>
            <input className="ui-field ui-field-lg" name="password" type="password" autoComplete="current-password" required />
          </label>
          {error ? (
            <p className="landing-dialog-error" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="landing-dialog-submit" disabled={pending}>
            {copy.submit}
          </Button>
        </form>
      </div>
    </div>
  );
}

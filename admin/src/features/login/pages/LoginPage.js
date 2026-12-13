import { useLogin } from '../hooks.js';

export function renderLogin(container, { onSuccess, message } = {}) {
  const loginAction = useLogin();

  container.innerHTML = `
    <div class="login-page">
      <section class="login-brand" aria-label="SOS">
        <div class="logo logo-on-dark">
          <span class="logo-mark" aria-hidden="true">S</span>
          <span class="logo-word">SOS</span>
        </div>
        <div class="login-brand-copy">
          <h1>SOS.<br />Exactly yours.</h1>
          <p>A workplace built for you: through conversation, not a catalog.</p>
        </div>
        <p class="login-brand-note">Only for registered users</p>
      </section>
      <main class="login-main">
        <form class="login-form" id="login-form" novalidate>
          <h2>Log in</h2>
          <p class="login-hint">Login and password are issued by the administrator</p>
          <p class="login-error" id="login-error" role="alert" hidden></p>
          <label class="field" for="login-login">
            <span>Login</span>
            <input id="login-login" name="login" type="text" autocomplete="username" required />
          </label>
          <label class="field" for="login-password">
            <span>Password</span>
            <input id="login-password" name="password" type="password" autocomplete="current-password" required />
          </label>
          <button type="submit">Sign in</button>
          <p class="login-forgot">Forgot your password? Ask the administrator to set a new one.</p>
        </form>
      </main>
    </div>
  `;

  const form = container.querySelector('#login-form');
  const errorEl = container.querySelector('#login-error');
  const passwordInput = form.password;
  const submit = form.querySelector('button[type="submit"]');

  function showError(text) {
    const hasError = Boolean(text);
    errorEl.hidden = !hasError;
    errorEl.textContent = text || '';
    passwordInput.classList.toggle('is-invalid', hasError);
    passwordInput.setAttribute('aria-invalid', hasError ? 'true' : 'false');
  }

  if (message) showError(message);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showError('');
    const login = form.login.value.trim();
    const password = form.password.value;
    if (!login || !password) {
      showError('Enter login and password.');
      return;
    }
    submit.disabled = true;
    try {
      const user = await loginAction.submit({ login, password });
      await onSuccess(user);
    } catch (err) {
      showError(err.message || 'Wrong login or password. After 5 mistakes, login locks for 10 minutes.');
      passwordInput.focus();
    } finally {
      submit.disabled = false;
    }
  });

  form.login.focus();
}

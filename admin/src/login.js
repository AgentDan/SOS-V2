export function renderLogin(container, { onSuccess }) {
  container.innerHTML = `
    <div class="auth-screen">
      <form class="auth-card" id="login-form" novalidate>
        <h1>Вход в админку</h1>
        <p class="auth-lead">Войдите учётной записью разработчика.</p>
        <label class="field">
          <span>Логин</span>
          <input name="login" type="text" autocomplete="username" required />
        </label>
        <label class="field">
          <span>Пароль</span>
          <input name="password" type="password" autocomplete="current-password" required />
        </label>
        <p class="form-error" id="login-error" role="alert" hidden></p>
        <button type="submit">Войти</button>
      </form>
    </div>
  `;

  const form = container.querySelector('#login-form');
  const errorEl = container.querySelector('#login-error');
  const submit = form.querySelector('button[type="submit"]');

  function showError(message) {
    errorEl.hidden = !message;
    errorEl.textContent = message || '';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showError('');
    const login = form.login.value;
    const password = form.password.value;
    submit.disabled = true;
    try {
      const user = await onSuccess({ login, password });
      return user;
    } catch (err) {
      showError(err.message || 'Неверный логин или пароль');
    } finally {
      submit.disabled = false;
    }
  });

  form.login.focus();
}

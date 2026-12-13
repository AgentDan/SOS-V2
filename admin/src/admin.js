import { api } from './api.js';
import { getUser } from './session.js';

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escapeHtml(value || '');
  return escapeHtml(date.toLocaleString('ru-RU'));
}

function roleLabel(role) {
  if (role === 'dev') return 'Dev';
  if (role === 'admin') return 'Admin';
  if (role === 'client') return 'Client';
  return role;
}

function roleOptions(selected) {
  return ['dev', 'admin', 'client']
    .map((role) => {
      const isSelected = role === selected ? ' selected' : '';
      return `<option value="${role}"${isSelected}>${roleLabel(role)}</option>`;
    })
    .join('');
}

export async function renderAdmin(container, { onBack, onLogout }) {
  const actor = getUser();
  container.innerHTML = `
    <div class="admin-screen">
      <header class="admin-header">
        <h1>Админка</h1>
        <div class="admin-header-actions">
          <button type="button" class="button-secondary" id="admin-back">Назад в комнату</button>
          <button type="button" class="button-secondary" id="admin-logout">Выйти</button>
        </div>
      </header>

      <section class="panel">
        <h2>Регистрация пользователя</h2>
        <p class="auth-lead">Создайте учётную запись и передайте логин и пароль пользователю.</p>
        <form id="register-form" class="register-form">
          <label class="field">
            <span>Логин</span>
            <input name="login" type="text" autocomplete="off" required />
          </label>
          <label class="field">
            <span>Пароль</span>
            <input name="password" type="password" autocomplete="new-password" required />
          </label>
          <label class="field">
            <span>Тип</span>
            <select name="role">${roleOptions('client')}</select>
          </label>
          <button type="submit">Зарегистрировать</button>
          <p class="form-status" id="register-status" role="status"></p>
        </form>
      </section>

      <section class="panel">
        <h2>Пользователи</h2>
        <p class="form-status" id="users-status" role="status"></p>
        <div class="table-wrap">
          <table class="users-table">
            <thead>
              <tr>
                <th>Логин</th>
                <th>Тип</th>
                <th>Статус</th>
                <th>Дата создания</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody id="users-body">
              <tr><td colspan="5">Загрузка…</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel panel-later">
        <h2>Права</h2>
        <p>позже</p>
      </section>

      <section class="panel panel-later">
        <h2>Проект клиента</h2>
        <p>позже</p>
      </section>
    </div>
  `;

  container.querySelector('#admin-back').addEventListener('click', () => onBack());
  container.querySelector('#admin-logout').addEventListener('click', () => onLogout());

  const registerForm = container.querySelector('#register-form');
  const registerStatus = container.querySelector('#register-status');
  const usersStatus = container.querySelector('#users-status');
  const usersBody = container.querySelector('#users-body');

  function setStatus(el, message, kind) {
    el.textContent = message || '';
    el.dataset.kind = kind || '';
  }

  async function loadUsers() {
    const data = await api('/api/admin/users');
    const users = data?.users || [];
    if (!users.length) {
      usersBody.innerHTML = '<tr><td colspan="5">Пользователей пока нет</td></tr>';
      return;
    }

    usersBody.innerHTML = users
      .map((user) => {
        const isSelf = actor && actor.login === user.login;
        const actions = `
            <div class="row-actions" data-id="${escapeHtml(user.id)}">
              <button type="button" data-action="role">Сменить тип</button>
              <button type="button" data-action="toggle">Отключить или включить</button>
              <button type="button" data-action="password">Сменить пароль</button>
              ${isSelf ? '' : '<button type="button" data-action="delete">Удалить</button>'}
              <div class="row-editor" hidden></div>
            </div>
          `;
        return `
          <tr>
            <td data-label="Логин">${escapeHtml(user.login)}</td>
            <td data-label="Тип">${escapeHtml(roleLabel(user.role))}</td>
            <td data-label="Статус">${user.disabled ? 'отключён' : 'активен'}</td>
            <td data-label="Дата создания">${formatDate(user.createdAt)}</td>
            <td data-label="Действия">${actions}</td>
          </tr>
        `;
      })
      .join('');
  }

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setStatus(registerStatus, '');
    const payload = {
      login: registerForm.login.value,
      password: registerForm.password.value,
      role: registerForm.role.value,
    };
    const button = registerForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await api('/api/admin/users', { method: 'POST', body: payload });
      registerForm.reset();
      registerForm.role.value = 'client';
      setStatus(registerStatus, 'Пользователь зарегистрирован', 'ok');
      await loadUsers();
    } catch (err) {
      setStatus(registerStatus, err.message || 'Не удалось зарегистрировать', 'error');
    } finally {
      button.disabled = false;
    }
  });

  usersBody.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const wrap = button.closest('.row-actions');
    if (!wrap) return;
    const id = wrap.dataset.id;
    const editor = wrap.querySelector('.row-editor');
    const action = button.dataset.action;
    setStatus(usersStatus, '');

    if (action === 'toggle') {
      const row = button.closest('tr');
      const currentlyDisabled = row?.querySelector('[data-label="Статус"]')?.textContent.trim() === 'отключён';
      try {
        await api(`/api/admin/users/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: { disabled: !currentlyDisabled },
        });
        setStatus(usersStatus, currentlyDisabled ? 'Пользователь включён' : 'Пользователь отключён', 'ok');
        await loadUsers();
      } catch (err) {
        setStatus(usersStatus, err.message || 'Не удалось изменить статус', 'error');
      }
      return;
    }

    if (action === 'role') {
      editor.hidden = false;
      editor.innerHTML = `
        <select data-role-select>${roleOptions()}</select>
        <button type="button" data-save="role">Сохранить</button>
      `;
      return;
    }

    if (action === 'password') {
      editor.hidden = false;
      editor.innerHTML = `
        <input type="password" data-password-input autocomplete="new-password" placeholder="Новый пароль" />
        <button type="button" data-save="password">Сохранить</button>
      `;
      return;
    }

    if (action === 'delete') {
      editor.hidden = false;
      editor.innerHTML = `
        <button type="button" data-save="delete">Подтвердить удаление</button>
      `;
    }
  });

  usersBody.addEventListener('click', async (event) => {
    const save = event.target.closest('button[data-save]');
    if (!save) return;
    const wrap = save.closest('.row-actions');
    if (!wrap) return;
    const id = wrap.dataset.id;
    try {
      if (save.dataset.save === 'role') {
        const role = wrap.querySelector('[data-role-select]').value;
        await api(`/api/admin/users/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: { role },
        });
        setStatus(usersStatus, 'Тип пользователя изменён', 'ok');
      }
      if (save.dataset.save === 'password') {
        const password = wrap.querySelector('[data-password-input]').value;
        await api(`/api/admin/users/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: { password },
        });
        setStatus(usersStatus, 'Пароль изменён', 'ok');
      }
      if (save.dataset.save === 'delete') {
        await api(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
        setStatus(usersStatus, 'Пользователь удалён', 'ok');
      }
      await loadUsers();
    } catch (err) {
      setStatus(usersStatus, err.message || 'Не удалось сохранить', 'error');
    }
  });

  try {
    await loadUsers();
  } catch (err) {
    usersBody.innerHTML = `<tr><td colspan="5">${escapeHtml(err.message || 'Не удалось загрузить список')}</td></tr>`;
  }
}

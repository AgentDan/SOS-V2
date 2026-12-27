import { hashPassword } from './passwords.js';
import { validateLogin, validatePassword, validateRole } from './validate.js';

export async function bootstrapFirstDev({ users, login, password, authConfig, log = console.log }) {
  const count = await users.count();
  if (count > 0) return { created: false, reason: 'exists' };

  const hasLogin = typeof login === 'string' && login.length > 0;
  const hasPassword = typeof password === 'string' && password.length > 0;
  if (!hasLogin || !hasPassword) {
    log(
      'SOS: нет пользователей, войти некому. Задайте DEV_LOGIN и DEV_PASSWORD в окружении, чтобы создать первую учётную запись dev.',
    );
    return { created: false, reason: 'missing-env' };
  }

  const loginError = validateLogin(login, authConfig);
  const passwordError = validatePassword(password, authConfig);
  const roleError = validateRole('dev');
  if (loginError || passwordError || roleError) {
    log(
      'SOS: первую учётную запись dev создать нельзя. Проверьте DEV_LOGIN и DEV_PASSWORD: логин без пробелов, пароль достаточной длины.',
    );
    return { created: false, reason: 'invalid-env' };
  }

  const passwordHash = await hashPassword(password);
  await users.create({
    login,
    role: 'dev',
    passwordHash,
    status: 'active',
    disabled: false,
  });
  log('SOS: создана первая учётная запись dev.');
  return { created: true };
}

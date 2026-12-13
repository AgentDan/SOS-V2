import { config } from '../config/index.js';
import { USER_ROLES } from './users-store.js';

export function validateLogin(login, authConfig = config.auth) {
  if (typeof login !== 'string') return 'Логин не должен быть пустым';
  if (!login.length) return 'Логин не должен быть пустым';
  if (/\s/.test(login)) return 'Логин не должен содержать пробелы';
  if (login.length > authConfig.maxLoginLength) return 'Логин слишком длинный';
  return null;
}

export function validatePassword(password, authConfig = config.auth) {
  if (typeof password !== 'string' || password.length < authConfig.minPasswordLength) {
    return 'Пароль слишком короткий';
  }
  if (password.length > authConfig.maxPasswordLength) return 'Пароль слишком длинный';
  return null;
}

export function validateRole(role) {
  if (!USER_ROLES.includes(role)) return 'Недопустимый тип пользователя';
  return null;
}

export const ROLE_RANK = {
  client: 1,
  admin: 2,
  dev: 3,
};

export function canManageRole(actorRole, targetRole) {
  return actorRole === 'dev' && USER_ROLES.includes(targetRole);
}

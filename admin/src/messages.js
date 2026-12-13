const SERVER_MESSAGES = {
  'Неверный логин или пароль':
    'Wrong login or password. After 5 mistakes, login locks for 10 minutes.',
  'Слишком много неудачных попыток входа. Попробуйте позже.':
    'Too many failed login attempts. Try again later.',
  'Требуется вход': 'Sign in is required.',
  'Не удалось выполнить запрос': 'The request could not be completed.',
};

export function englishAuthMessage(message) {
  if (!message) return 'Wrong login or password. After 5 mistakes, login locks for 10 minutes.';
  return SERVER_MESSAGES[message] || message;
}

export const LANGS = ['en', 'ru', 'sr'];
export const STORAGE_KEY = 'sos.lang';

export const dictionary = {
  en: {
    headline1: 'SOS.',
    headline2: 'Exactly yours.',
    sentence: 'A workplace built around a person, not a set of products off the shelf.',
    footerLeft: 'SALES OPERATION SYSTEM',
    signIn: 'Sign in',
    dialogTitle: 'Sign in',
    loginLabel: 'Login',
    passwordLabel: 'Password',
    submit: 'Sign in',
    close: 'Close',
    wrongCredentials: 'Wrong login or password',
    sessionExpired: 'Please sign in',
  },
  ru: {
    headline1: 'SOS.',
    headline2: 'Точно ваше.',
    sentence: 'Рабочее место, построенное вокруг человека, а не набор готовых товаров с полки.',
    footerLeft: 'SALES OPERATION SYSTEM',
    signIn: 'Войти',
    dialogTitle: 'Вход',
    loginLabel: 'Логин',
    passwordLabel: 'Пароль',
    submit: 'Войти',
    close: 'Закрыть',
    wrongCredentials: 'Неверный логин или пароль',
    sessionExpired: 'Пожалуйста, войдите',
  },
  sr: {
    headline1: 'SOS.',
    headline2: 'Tačno vaše.',
    sentence: 'Radno mesto izgrađeno oko čoveka, a ne skup gotovih proizvoda sa police.',
    footerLeft: 'SALES OPERATION SYSTEM',
    signIn: 'Prijava',
    dialogTitle: 'Prijava',
    loginLabel: 'Korisničko ime',
    passwordLabel: 'Lozinka',
    submit: 'Prijavi me',
    close: 'Zatvori',
    wrongCredentials: 'Pogrešno korisničko ime ili lozinka',
    sessionExpired: 'Molimo prijavite se',
  },
};

export function textsFor(lang) {
  return dictionary[lang] || dictionary.en;
}

export function getInitialLang() {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'ru' || stored === 'sr') return stored;
  } catch {
    // Storage may be blocked.
  }
  return 'en';
}

export function saveLang(lang) {
  if (lang !== 'en' && lang !== 'ru' && lang !== 'sr') return;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, lang);
  } catch {
    // Storage may be blocked.
  }
}

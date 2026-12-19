import { getInitialLang, LANGS, saveLang, STORAGE_KEY } from '../landing/i18n.js';

export { getInitialLang, LANGS, saveLang, STORAGE_KEY };

export const dictionary = {
  en: {
    send: 'Send',
    placeholder: 'Say or type…',
    placeholderListening: 'Listening…',
    micIdle: 'Start speech input',
    micListening: 'Stop speech input',
    micUnavailable: 'This browser has no speech input',
    voiceError: 'Could not recognize speech, please type',
    done: 'Done',
    showYes: 'Yes, everything is correct',
    showChange: 'Change',
    consultant: 'Consultant',
    admin: 'Admin',
    logout: 'Log out',
    dialogDone: 'The questionnaire is complete.',
  },
  sr: {
    send: 'Pošalji',
    placeholder: 'Recite ili napišite…',
    placeholderListening: 'Slušam…',
    micIdle: 'Pokreni unos govorom',
    micListening: 'Zaustavi unos govorom',
    micUnavailable: 'Ovaj pregledač nema unos govorom',
    voiceError: 'Govor nije prepoznat, napišite tekstom',
    done: 'Gotovo',
    showYes: 'Da, sve je tačno',
    showChange: 'Izmeni',
    consultant: 'Konsultant',
    admin: 'Admin',
    logout: 'Odjava',
    dialogDone: 'Upitnik je završen.',
  },
  ru: {
    send: 'Отправить',
    placeholder: 'Скажите или напишите…',
    placeholderListening: 'Слушаю…',
    micIdle: 'Начать голосовой ввод',
    micListening: 'Остановить голосовой ввод',
    micUnavailable: 'В этом браузере нет голосового ввода',
    voiceError: 'Не удалось распознать речь, напишите текстом',
    done: 'Готово',
    showYes: 'Да, всё верно',
    showChange: 'Изменить',
    consultant: 'Консультант',
    admin: 'Админка',
    logout: 'Выйти',
    dialogDone: 'Анкета закончена.',
  },
};

export function textsFor(lang) {
  return dictionary[lang] || dictionary.en;
}

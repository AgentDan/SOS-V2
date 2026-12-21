import { LANGS } from './i18n.js';
import { choiceClass } from '../ui/choice.js';

export function LanguageSwitch({ lang, onChange }) {
  return (
    <div className="landing-langs" role="group" aria-label="Language">
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          className={choiceClass({ selected: lang === code })}
          aria-pressed={lang === code}
          onClick={() => onChange(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

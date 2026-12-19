import { LANGS } from './i18n.js';

export function LanguageSwitch({ lang, onChange }) {
  return (
    <div className="landing-langs">
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          className={lang === code ? 'landing-lang is-current' : 'landing-lang'}
          aria-pressed={lang === code}
          onClick={() => onChange(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

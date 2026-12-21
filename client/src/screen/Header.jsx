import { LANGS } from './i18n.js';
import { Button } from '../ui/Button.jsx';

export function Header({
  login,
  lang,
  copy,
  onLang,
  onLogout,
}) {
  return (
    <header className="pointer-events-auto flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line bg-cream/80 px-3 py-1 text-sm text-ink">
      <span className="font-display font-semibold tracking-wide">SOS</span>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-muted">{login}</span>
        <div className="flex items-center gap-1" role="group" aria-label="Language">
          {LANGS.map((code, index) => (
            <span key={code} className="flex items-center gap-1">
              {index > 0 ? <span aria-hidden="true">/</span> : null}
              <button
                type="button"
                className={`ui-choice min-h-8 px-2 ${lang === code ? 'is-on' : ''}`}
                aria-pressed={lang === code}
                onClick={() => onLang(code)}
              >
                {code}
              </button>
            </span>
          ))}
        </div>
        <Button kind="secondary" onClick={onLogout}>
          {copy.logout}
        </Button>
      </div>
    </header>
  );
}

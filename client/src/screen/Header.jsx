import { LANGS } from './i18n.js';

export function Header({
  login,
  lang,
  copy,
  canOpenAdmin,
  onLang,
  onOpenAdmin,
  onLogout,
}) {
  return (
    <header className="pointer-events-auto flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#d3dee6] bg-[rgba(255,255,255,0.78)] px-3 py-1 text-sm text-[#24313a]">
      <span className="font-medium tracking-wide">SOS</span>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-[#3d4d58]">{login}</span>
        <div className="flex items-center gap-1" role="group" aria-label="Language">
          {LANGS.map((code, index) => (
            <span key={code} className="flex items-center gap-1">
              {index > 0 ? <span aria-hidden="true">/</span> : null}
              <button
                type="button"
                className={`cursor-pointer bg-transparent px-0.5 ${lang === code ? 'font-medium underline underline-offset-2' : 'text-[#3d4d58]'}`}
                aria-pressed={lang === code}
                onClick={() => onLang(code)}
              >
                {code}
              </button>
            </span>
          ))}
        </div>
        {canOpenAdmin ? (
          <button
            type="button"
            className="cursor-pointer rounded-[10px] bg-[#4d6b7c] px-3 py-1.5 text-[#f7fbfc]"
            onClick={onOpenAdmin}
          >
            {copy.admin}
          </button>
        ) : null}
        <button
          type="button"
          className="cursor-pointer rounded-[10px] border border-[#c5d3dc] bg-[#e7eef3] px-3 py-1.5 text-[#2d4250]"
          onClick={onLogout}
        >
          {copy.logout}
        </button>
      </div>
    </header>
  );
}

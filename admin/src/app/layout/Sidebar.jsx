import { sections } from '../sections.js';

function roleLabel(role) {
  if (role === 'dev') return 'Dev';
  if (role === 'admin') return 'Admin';
  if (role === 'client') return 'Client';
  return role || '';
}

function initials(login) {
  const text = String(login || '?').trim();
  return text.slice(0, 1).toUpperCase() || '?';
}

const roleTone = {
  dev: 'bg-[#d9efe4] text-ok',
  admin: 'bg-amber-soft text-amber-ink',
  client: 'bg-[#ece7dc] text-ink',
};

export function Sidebar({ user, page, icons = {}, onLogout }) {
  let lastGroup;
  return (
    <aside className="flex min-h-screen flex-col gap-5 bg-charcoal px-4 py-5 text-white max-lg:min-h-0">
      <div className="flex items-center gap-2.5 px-2">
        <span className="inline-flex size-8 items-center justify-center rounded-[9px] bg-orange font-display text-[15px] font-bold">
          S
        </span>
        <span className="flex flex-col leading-none">
          <span className="font-display text-sm font-bold tracking-wide">SOS</span>
          <span className="mt-1 text-[11px] text-[#c4beb2]">admin</span>
        </span>
      </div>
      <nav className="flex flex-col gap-1" aria-label="Admin">
        {sections.map((section) => {
          const group =
            section.group && section.group !== lastGroup ? (
              <p key={`${section.id}-group`} className="mx-2.5 mt-3.5 mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-[#c4beb2] uppercase">
                {section.group}
              </p>
            ) : null;
          lastGroup = section.group;
          const active = page === section.id;
          const href = section.id === 'catalog' ? '?tab=products#/catalog' : section.path;
          return (
            <span key={section.id} className="contents">
              {group}
              <a
                className={`relative flex min-h-10 items-center gap-2.5 rounded-[10px] px-2.5 font-medium text-[#d7d2c8] no-underline hover:bg-[#2a2b2f] hover:text-white ${active ? 'bg-[#323338] text-white before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.75 before:rounded-full before:bg-orange' : ''}`}
                href={href}
                aria-current={active ? 'page' : undefined}
              >
                {icons[section.id] ? (
                  <span className="[&_svg]:size-[18px] [&_svg]:shrink-0" dangerouslySetInnerHTML={{ __html: icons[section.id] }} />
                ) : null}
                <span>{section.title}</span>
              </a>
            </span>
          );
        })}
      </nav>
      <div className="mt-auto">
        <div className="flex items-center gap-2 rounded-xl bg-[#26272b] p-2">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-orange font-semibold" aria-hidden="true">
            {initials(user?.login)}
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-sm font-semibold">{user?.login || ''}</span>
            <span className={`self-start rounded-full px-2 py-0.5 text-[11px] font-semibold ${roleTone[user?.role] || roleTone.client}`}>
              {roleLabel(user?.role)}
            </span>
          </span>
          <button
            type="button"
            className="ml-auto h-10 shrink-0 cursor-pointer rounded-lg border border-[#3a3b40] bg-[#1a1b1e] px-2 text-xs font-medium text-white hover:bg-[#2a2b2f]"
            onClick={() => onLogout?.()}
          >
            Log out
          </button>
        </div>
      </div>
    </aside>
  );
}

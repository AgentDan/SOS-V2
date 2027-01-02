import { Logo } from '../../shared/ui/Logo.jsx';
import { sectionsForPermissions } from '../sections.js';

export function Sidebar({
  page,
  icons = {},
  permissions = [],
  collapsed = true,
  onToggle,
}) {
  const rail = sectionsForPermissions(permissions).filter((section) => section.rail);
  const toggleLabel = collapsed ? 'Развернуть меню' : 'Свернуть меню';

  return (
    <aside className={`flex bg-charcoal text-white max-[390px]:w-full max-[390px]:flex-row max-[390px]:items-center max-[390px]:gap-2 max-[390px]:overflow-x-auto max-[390px]:px-3 max-[390px]:py-2 min-[391px]:h-full min-[391px]:flex-col min-[391px]:items-center min-[391px]:gap-4 min-[391px]:py-5 ${collapsed ? 'min-[391px]:w-[56px]' : 'min-[391px]:w-[84px]'}`}>
      <div className="flex shrink-0 flex-col items-center gap-1 max-[390px]:flex-row max-[390px]:gap-2">
        <Logo stacked />
        <span className={`font-display text-cap font-semibold tracking-wide ${collapsed ? 'min-[391px]:hidden' : ''}`}>SOS</span>
      </div>
      <nav className="flex max-[390px]:flex-row max-[390px]:gap-1 min-[391px]:w-full min-[391px]:flex-1 min-[391px]:flex-col min-[391px]:gap-1 min-[391px]:px-1.5" aria-label="Admin">
        {rail.map((section) => {
          const active = page === section.id;
          const href = section.id === 'catalog' ? '?tab=products#/catalog' : section.path;
          return (
            <a
              key={section.id}
              className={`relative flex min-h-10 flex-col items-center justify-center gap-1 rounded-ctl px-1 py-2 text-cap font-medium text-rail-text no-underline hover:bg-rail-hover hover:text-white ${active ? 'bg-rail-active text-white before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-full before:bg-orange' : ''}`}
              href={href}
              title={collapsed ? section.title : undefined}
              aria-label={collapsed ? section.title : undefined}
              aria-current={active ? 'page' : undefined}
            >
              {icons[section.id] ? (
                <span
                  className={`[&_svg]:shrink-0 ${collapsed ? 'min-[391px]:[&_svg]:size-5 [&_svg]:size-[18px]' : '[&_svg]:size-[18px]'}`}
                  dangerouslySetInnerHTML={{ __html: icons[section.id] }}
                />
              ) : null}
              <span className={collapsed ? 'min-[391px]:hidden' : ''}>{section.title}</span>
            </a>
          );
        })}
      </nav>
      <button
        type="button"
        className="mt-auto hidden size-9 shrink-0 cursor-pointer items-center justify-center rounded-ctl border-0 bg-transparent text-rail-text hover:bg-rail-hover hover:text-white min-[391px]:inline-flex"
        title={toggleLabel}
        aria-label={toggleLabel}
        onClick={onToggle}
      >
        <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
          {collapsed ? (
            <path d="M6 3.5 10.5 8 6 12.5M9.5 3.5 14 8 9.5 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path d="M10 3.5 5.5 8 10 12.5M6.5 3.5 2 8 6.5 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          )}
        </svg>
      </button>
    </aside>
  );
}

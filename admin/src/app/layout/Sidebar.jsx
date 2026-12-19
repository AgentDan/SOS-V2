import { Logo } from '../../shared/ui/Logo.jsx';
import { sectionsForPermissions } from '../sections.js';

export function Sidebar({ page, icons = {}, permissions = [] }) {
  const rail = sectionsForPermissions(permissions).filter((section) => section.rail);

  return (
    <aside className="flex bg-charcoal text-white max-[390px]:w-full max-[390px]:flex-row max-[390px]:items-center max-[390px]:gap-2 max-[390px]:overflow-x-auto max-[390px]:px-3 max-[390px]:py-2 min-[391px]:min-h-screen min-[391px]:w-[84px] min-[391px]:flex-col min-[391px]:items-center min-[391px]:gap-4 min-[391px]:py-5">
      <div className="flex shrink-0 flex-col items-center gap-1 max-[390px]:flex-row max-[390px]:gap-2">
        <Logo stacked />
        <span className="font-display text-cap font-semibold tracking-wide">SOS</span>
      </div>
      <nav className="flex max-[390px]:flex-row max-[390px]:gap-1 min-[391px]:w-full min-[391px]:flex-col min-[391px]:gap-1 min-[391px]:px-1.5" aria-label="Admin">
        {rail.map((section) => {
          const active = page === section.id;
          const href = section.id === 'catalog' ? '?tab=products#/catalog' : section.path;
          return (
            <a
              key={section.id}
              className={`relative flex min-h-10 flex-col items-center justify-center gap-1 rounded-ctl px-1 py-2 text-cap font-medium text-rail-text no-underline hover:bg-rail-hover hover:text-white ${active ? 'bg-rail-active text-white before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-full before:bg-orange' : ''}`}
              href={href}
              aria-current={active ? 'page' : undefined}
            >
              {icons[section.id] ? (
                <span className="[&_svg]:size-[18px] [&_svg]:shrink-0" dangerouslySetInnerHTML={{ __html: icons[section.id] }} />
              ) : null}
              <span>{section.title}</span>
            </a>
          );
        })}
      </nav>
    </aside>
  );
}

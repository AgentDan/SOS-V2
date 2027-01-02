import { useEffect, useMemo, useState } from 'react';
import { ChromeContext } from '../../shared/chrome.js';
import { sectionById } from '../sections.js';
import { PageHeader } from './PageHeader.jsx';
import { Sidebar } from './Sidebar.jsx';
import { readSidebarCollapsed, writeSidebarCollapsed } from './sidebarPref.js';

export function AppShell({ user, page, onLogout, icons, children }) {
  const title = sectionById(page)?.title || '';
  const [hidePageTitle, setHidePageTitle] = useState(false);
  const [fitViewport, setFitViewport] = useState(false);
  const [collapsed, setCollapsed] = useState(() => readSidebarCollapsed());
  const chrome = useMemo(
    () => ({ hidePageTitle, setHidePageTitle, fitViewport, setFitViewport }),
    [hidePageTitle, fitViewport],
  );

  useEffect(() => {
    writeSidebarCollapsed(collapsed);
  }, [collapsed]);

  const rail = collapsed ? '56px' : '84px';
  const compactChrome = hidePageTitle;

  return (
    <ChromeContext.Provider value={chrome}>
      <div
        className={`grid bg-cream max-[390px]:grid-cols-1 min-[391px]:grid-cols-[var(--rail)_minmax(0,1fr)] ${fitViewport ? 'min-h-screen [@media(min-width:1280px)_and_(min-height:640px)]:h-[100dvh] [@media(min-width:1280px)_and_(min-height:640px)]:overflow-hidden' : 'min-h-screen'}`}
        style={{ '--rail': rail }}
      >
        <Sidebar
          page={page}
          icons={icons}
          permissions={user?.permissions}
          collapsed={collapsed}
          onToggle={() => setCollapsed((value) => !value)}
        />
        <div className={`flex min-w-0 flex-col ${fitViewport ? '[@media(min-width:1280px)_and_(min-height:640px)]:min-h-0 [@media(min-width:1280px)_and_(min-height:640px)]:overflow-hidden' : ''}`}>
          <main className={`min-w-0 ${compactChrome ? `flex min-h-0 flex-1 flex-col p-3${fitViewport ? ' [@media(min-width:1280px)_and_(min-height:640px)]:overflow-hidden' : ''}` : 'p-4 sm:p-7'}`}>
            <PageHeader
              title={title}
              user={user}
              onLogout={onLogout}
              hideTitle={hidePageTitle}
              compact={compactChrome}
            />
            {children}
          </main>
        </div>
      </div>
    </ChromeContext.Provider>
  );
}

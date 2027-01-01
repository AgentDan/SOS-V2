import { useMemo, useState } from 'react';
import { ChromeContext } from '../../shared/chrome.js';
import { sectionById } from '../sections.js';
import { PageHeader } from './PageHeader.jsx';
import { Sidebar } from './Sidebar.jsx';

export function AppShell({ user, page, onLogout, icons, children }) {
  const title = sectionById(page)?.title || '';
  const [hidePageTitle, setHidePageTitle] = useState(false);
  const chrome = useMemo(() => ({ hidePageTitle, setHidePageTitle }), [hidePageTitle]);

  return (
    <ChromeContext.Provider value={chrome}>
      <div className="grid min-h-screen bg-cream max-[390px]:grid-cols-1 min-[391px]:grid-cols-[84px_minmax(0,1fr)]">
        <Sidebar page={page} icons={icons} permissions={user?.permissions} />
        <div className="flex min-w-0 flex-col">
          <main className="min-w-0 p-4 sm:p-7">
            <PageHeader title={title} user={user} onLogout={onLogout} hideTitle={hidePageTitle} />
            {children}
          </main>
        </div>
      </div>
    </ChromeContext.Provider>
  );
}

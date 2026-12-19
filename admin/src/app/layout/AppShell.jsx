import { sectionById } from '../sections.js';
import { PageHeader } from './PageHeader.jsx';
import { Sidebar } from './Sidebar.jsx';

export function AppShell({ user, page, onLogout, icons, children }) {
  const title = sectionById(page)?.title || '';

  return (
    <div className="grid min-h-screen bg-cream max-[390px]:grid-cols-1 min-[391px]:grid-cols-[84px_minmax(0,1fr)]">
      <Sidebar page={page} icons={icons} permissions={user?.permissions} />
      <div className="flex min-w-0 flex-col">
        <main className="min-w-0 p-4 sm:p-7">
          <PageHeader title={title} user={user} onLogout={onLogout} />
          {children}
        </main>
      </div>
    </div>
  );
}

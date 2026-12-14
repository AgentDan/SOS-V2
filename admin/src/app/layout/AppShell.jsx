import { Sidebar } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';

export function AppShell({ user, page, breadcrumb, onLogout, icons, children }) {
  return (
    <div className="grid min-h-screen bg-cream lg:grid-cols-[264px_minmax(0,1fr)]">
      <Sidebar user={user} page={page} icons={icons} onLogout={onLogout} />
      <div className="flex min-w-0 flex-col">
        <Topbar breadcrumb={breadcrumb} />
        <main className={page === 'projects' ? 'min-w-0' : 'min-w-0 p-7'}>{children}</main>
      </div>
    </div>
  );
}

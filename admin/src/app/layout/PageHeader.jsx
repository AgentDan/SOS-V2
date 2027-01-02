import { useEffect, useState } from 'react';
import { PageTitle } from '../../shared/ui/PageTitle.jsx';
import { AccountMenu } from './AccountMenu.jsx';

export function PageHeader({ title, user, onLogout, hideTitle = false, compact = false }) {
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setNotice('');
  }, [title]);

  return (
    <header className={`${compact ? 'mb-2 h-10 shrink-0' : hideTitle ? 'mb-2' : 'mb-4'} flex flex-wrap items-center justify-between gap-4`}>
      <div>
        {hideTitle ? null : <PageTitle>{title}</PageTitle>}
        {notice ? (
          <p className="mt-2 text-sm text-muted" role="status">
            {notice}
          </p>
        ) : null}
      </div>
      <AccountMenu user={user} onLogout={onLogout} onNotice={setNotice} />
    </header>
  );
}

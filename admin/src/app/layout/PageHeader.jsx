import { useEffect, useState } from 'react';
import { PageTitle } from '../../shared/ui/PageTitle.jsx';
import { AccountMenu } from './AccountMenu.jsx';

export function PageHeader({ title, user, onLogout }) {
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setNotice('');
  }, [title]);

  return (
    <header className="mb-4 flex flex-wrap items-start justify-between gap-4">
      <div>
        <PageTitle>{title}</PageTitle>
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

import { useEffect, useRef, useState } from 'react';
import { usePendingChanges } from '../../shared/publish/usePendingChanges.js';

export function Topbar({ breadcrumb }) {
  const searchRef = useRef(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    let alive = true;
    usePendingChanges().then((result) => {
      if (alive) setCount(result.count || 0);
    });
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      alive = false;
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-cream px-7 py-4">
      <p className="m-0 font-medium text-muted">{breadcrumb}</p>
      <div className="flex items-end gap-3">
        <label className="relative flex w-[340px] max-w-full flex-col gap-1 text-[13px] font-medium" htmlFor="admin-search">
          <span>Search</span>
          <input
            ref={searchRef}
            id="admin-search"
            type="search"
            placeholder="Search: products, questions, needs, screens"
            autoComplete="off"
            className="h-11 rounded-[10px] border border-line-strong bg-white pr-16 pl-3"
          />
          <kbd className="absolute right-2 bottom-2.5 rounded-md border border-line-strong bg-cream px-1.5 text-[11px] font-medium text-muted">
            Ctrl K
          </kbd>
        </label>
        <button type="button" className="inline-flex h-11 items-center gap-2 rounded-full bg-amber-soft px-3.5 font-semibold whitespace-nowrap text-amber-ink">
          <span className="size-2 rounded-full bg-[#c9841a]" aria-hidden="true" />
          {count > 0 ? `Unpublished: ${count}` : 'Unpublished'}
        </button>
      </div>
    </header>
  );
}

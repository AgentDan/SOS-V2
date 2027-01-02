export function Sheet({ attached = false, tabsInside = false, compact = false, className = '', children }) {
  const pad = compact ? 'p-3' : `px-5 pb-5 ${tabsInside ? '' : 'pt-5'}`;
  return (
    <div className={`rounded-card border border-line bg-white ${pad} ${attached ? 'rounded-tl-none' : ''} ${compact ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : ''} ${className}`}>
      {children}
    </div>
  );
}

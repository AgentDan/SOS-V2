export function Sheet({ attached = false, tabsInside = false, className = '', children }) {
  return (
    <div className={`rounded-card border border-line bg-white px-5 pb-5 ${attached ? 'rounded-tl-none' : ''} ${tabsInside ? '' : 'pt-5'} ${className}`}>
      {children}
    </div>
  );
}

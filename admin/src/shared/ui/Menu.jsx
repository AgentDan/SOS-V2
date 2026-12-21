export function Menu({ children, className = '', role = 'menu', ...props }) {
  return (
    <div
      className={`absolute z-10 flex min-w-[220px] flex-col rounded-card border border-line bg-white p-1.5 shadow-sm ${className}`}
      role={role}
      {...props}
    >
      {children}
    </div>
  );
}

export function MenuItem({ children, active = false, className = '', role = 'menuitem', ...props }) {
  return (
    <button
      type="button"
      role={role}
      className={`cursor-pointer rounded-ctl border-0 bg-transparent px-3 py-2.5 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${active ? 'bg-hover' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

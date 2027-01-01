export function FrameBand({ className = '', compact = false, children }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-t-card bg-charcoal px-4 text-white ${compact ? 'py-1' : 'py-3.5'} ${className}`}>
      {children}
    </div>
  );
}

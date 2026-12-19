export function FrameBand({ className = '', children }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-t-card bg-charcoal px-4 py-3.5 text-white ${className}`}>
      {children}
    </div>
  );
}

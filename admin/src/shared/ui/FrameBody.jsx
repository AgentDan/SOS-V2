export function FrameBody({ className = '', compact = false, children }) {
  return (
    <div className={`rounded-b-card bg-sand ${compact ? 'flex min-h-0 flex-1 flex-col p-2' : 'px-4 pt-3.5 pb-4'} ${className}`}>
      {children}
    </div>
  );
}

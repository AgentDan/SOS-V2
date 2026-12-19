export function FrameBody({ className = '', children }) {
  return (
    <div className={`rounded-b-card bg-sand px-4 pt-3.5 pb-4 ${className}`}>
      {children}
    </div>
  );
}

export const CLIENT_DENIED_MESSAGE = 'This account has no access to the admin';

export function DeniedPage({ onLogout }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream p-6">
      <div className="flex w-full max-w-[420px] flex-col gap-3.5 rounded-[14px] border border-line bg-white p-6">
        <div className="inline-flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-[9px] bg-orange font-display text-[15px] font-bold" aria-hidden="true">S</span>
          <span className="font-display text-[15px] font-bold tracking-wide">SOS</span>
        </div>
        <h1 className="m-0 font-display text-2xl font-bold">No access</h1>
        <p className="m-0 text-muted">{CLIENT_DENIED_MESSAGE}</p>
        <button type="button" className="h-11 cursor-pointer rounded-[10px] bg-ember font-semibold text-white" onClick={() => onLogout()}>
          Log out
        </button>
      </div>
    </main>
  );
}

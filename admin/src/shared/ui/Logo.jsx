export function Logo({ withWord = false, stacked = false, wordClassName = '' }) {
  return (
    <span className={`inline-flex ${stacked ? 'flex-col items-center gap-1' : 'items-center gap-2.5'}`}>
      <span
        className="inline-flex size-8 items-center justify-center rounded-ctl bg-orange font-display text-sm font-semibold text-white"
        aria-hidden="true"
      >
        S
      </span>
      {withWord ? (
        <span className={`font-display text-sm font-semibold tracking-wide ${wordClassName}`}>SOS</span>
      ) : null}
    </span>
  );
}

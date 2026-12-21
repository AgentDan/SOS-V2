export function Switch({
  id,
  checked = false,
  disabled = false,
  label,
  onChange,
  className = '',
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-line-strong hover:border-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-ok' : 'bg-sand'} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block size-5 rounded-full bg-white ${checked ? 'translate-x-5' : 'translate-x-0.5'}`}
      />
    </button>
  );
}

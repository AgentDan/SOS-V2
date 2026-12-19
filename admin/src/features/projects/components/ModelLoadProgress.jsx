export function ModelLoadProgress({ label, value }) {
  const known = typeof value === 'number' && Number.isFinite(value);
  const percent = known ? Math.max(0, Math.min(100, Math.round(value * 100))) : null;

  return (
    <div className="mt-2">
      <p className="m-0 text-ui text-muted" role="status">
        {percent == null ? label : `${label} ${percent}%`}
      </p>
      <div
        className="mt-1.5 h-2 overflow-hidden rounded-ctl bg-sand"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent == null ? undefined : percent}
      >
        <div
          className="h-full bg-ember"
          style={{ width: `${percent == null ? 35 : percent}%` }}
        />
      </div>
    </div>
  );
}

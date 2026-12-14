export function Field({
  id,
  label,
  error,
  hint,
  labelHidden = false,
  className = '',
  children,
}) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className={`flex flex-col gap-1.5 text-ui font-medium ${className}`}>
      {label ? (
        <label className={labelHidden ? 'sr-only' : undefined} htmlFor={id}>
          {label}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="m-0 text-ui text-danger" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p className="m-0 text-ui text-muted" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

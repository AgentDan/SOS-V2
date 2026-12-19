const kinds = {
  primary: 'border border-transparent bg-ember text-white hover:bg-ember',
  secondary: 'border border-line-strong bg-white text-ink hover:bg-hover',
  danger: 'border border-danger bg-white text-danger hover:bg-danger-soft',
};

const darkKinds = {
  secondary: 'border border-rail-line bg-transparent text-white hover:bg-rail-hover',
  danger: 'border border-rail-line bg-transparent text-white hover:bg-rail-hover',
};

const sizes = {
  md: 'h-10',
  lg: 'h-11',
};

export function Button({
  kind = 'primary',
  size = 'md',
  disabled = false,
  type = 'button',
  className = '',
  onDark = false,
  children,
  ...props
}) {
  const kindClass = onDark && darkKinds[kind]
    ? darkKinds[kind]
    : (kinds[kind] || kinds.primary);

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center rounded-ctl px-3.5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size] || sizes.md} ${kindClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

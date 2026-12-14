const kinds = {
  primary: 'border border-transparent bg-ember text-white hover:bg-ember',
  secondary: 'border border-line-strong bg-white text-ink hover:bg-hover',
  danger: 'border border-danger bg-white text-danger hover:bg-danger-soft',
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
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center rounded-ctl px-3.5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size] || sizes.md} ${kinds[kind] || kinds.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

const kinds = {
  primary: 'ui-btn-primary',
  secondary: 'ui-btn-secondary',
  danger: 'ui-btn-danger',
};

const sizes = {
  md: '',
  lg: 'ui-btn-lg',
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
  const kindClass = kinds[kind] || kinds.primary;

  return (
    <button
      type={type}
      disabled={disabled}
      className={`ui-btn ${sizes[size] || ''} ${kindClass} ${onDark ? 'ui-btn-on-dark' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

import { forwardRef } from 'react';

const kinds = {
  primary: 'ui-btn-primary',
  secondary: 'ui-btn-secondary',
  danger: 'ui-btn-danger',
};

const sizes = {
  md: '',
  lg: 'ui-btn-lg',
};

export const Button = forwardRef(function Button({
  kind = 'primary',
  size = 'md',
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...props
}, ref) {
  const kindClass = kinds[kind] || kinds.primary;

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      className={`ui-btn ${sizes[size] || ''} ${kindClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
});

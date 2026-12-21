import { forwardRef } from 'react';

export function controlClassName({ size = 'md', invalid = false } = {}) {
  const height = size === 'lg' ? 'ui-field-lg' : '';
  return `ui-field ${height} ${invalid ? 'ui-field-invalid' : ''}`.trim();
}

export const TextInput = forwardRef(function TextInput(
  { id, size = 'md', invalid = false, className = '', ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      id={id}
      aria-invalid={invalid ? 'true' : undefined}
      className={`${controlClassName({ size, invalid })} ${className}`}
      {...props}
    />
  );
});

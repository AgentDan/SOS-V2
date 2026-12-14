import { forwardRef } from 'react';

export function controlClassName({ size = 'md', invalid = false } = {}) {
  const height = size === 'lg' ? 'h-11' : 'h-10';
  return `${height} rounded-ctl bg-white px-3 font-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${invalid ? 'border-2 border-danger' : 'border border-line-strong'}`;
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

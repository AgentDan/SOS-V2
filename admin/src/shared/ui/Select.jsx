import { controlClassName } from './TextInput.jsx';

export function Select({
  id,
  size = 'md',
  invalid = false,
  className = '',
  children,
  ...props
}) {
  return (
    <select
      id={id}
      aria-invalid={invalid ? 'true' : undefined}
      className={`${controlClassName({ size, invalid })} ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

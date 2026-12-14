export function Table({ children, className = '', wrap = true }) {
  const table = <table className={`w-full border-collapse ${className}`}>{children}</table>;
  if (!wrap) return table;
  return <div className="overflow-x-auto rounded-card border border-line bg-white">{table}</div>;
}

export function Th({ children, className = '', ...props }) {
  return (
    <th scope="col" className={`px-3 py-3 text-left text-xs font-semibold text-muted ${className}`} {...props}>
      {children}
    </th>
  );
}

export function Td({ children, className = '', ...props }) {
  return (
    <td className={`border-t border-line px-3 py-3 ${className}`} {...props}>
      {children}
    </td>
  );
}

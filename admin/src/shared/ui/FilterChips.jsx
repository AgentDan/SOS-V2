export function FilterChips({ label, items, selected, onSelect }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {items.map((item) => {
        const active = item.id === selected;
        return (
          <button
            key={item.id}
            type="button"
            className={`ui-choice ${active ? 'is-on' : ''}`}
            aria-pressed={active}
            onClick={() => onSelect(item.id)}
          >
            {item.label}
            {item.count != null ? ` · ${item.count}` : ''}
          </button>
        );
      })}
    </div>
  );
}

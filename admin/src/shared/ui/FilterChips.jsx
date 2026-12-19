export function FilterChips({ label, items, selected, onSelect }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {items.map((item) => {
        const active = item.id === selected;
        return (
          <button
            key={item.id}
            type="button"
            className={`min-h-9 cursor-pointer rounded-chip px-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${active ? 'border border-charcoal bg-charcoal text-white' : 'border border-line-strong bg-white'}`}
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

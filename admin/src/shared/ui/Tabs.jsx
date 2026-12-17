export function Tabs({ label, tabs, selected, onSelect }) {
  return (
    <div className="mb-3 flex gap-4 border-b border-line" role="tablist" aria-label={label}>
      {tabs.map((tab) => {
        const active = tab.id === selected;
        return (
          <button
            key={tab.id}
            type="button"
            className={`-mb-px cursor-pointer border-0 border-b-2 bg-transparent px-0.5 pt-2 pb-2.5 font-semibold ${active ? 'border-ember text-ink' : 'border-transparent text-muted'}`}
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

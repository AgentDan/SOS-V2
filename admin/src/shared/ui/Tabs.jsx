export function Tabs({ label, tabs, selected, onSelect }) {
  return (
    <div className="mb-4 flex gap-6 border-b border-line" role="tablist" aria-label={label}>
      {tabs.map((tab) => {
        const active = tab.id === selected;
        return (
          <button
            key={tab.id}
            type="button"
            className={`-mb-px cursor-pointer border-0 border-b-2 bg-transparent pt-3.5 pb-2.5 font-semibold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${active ? 'border-ember text-ink' : 'border-transparent text-muted'}`}
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(tab.id)}
          >
            {tab.label}
            {tab.count != null ? (
              <span className={`ml-1.5 rounded-chip px-1.5 text-cap font-semibold ${active ? 'bg-charcoal text-white' : 'bg-sand text-muted'}`}>
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

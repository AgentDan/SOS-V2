export function FolderTabs({ label, tabs, selected, onSelect }) {
  return (
    <div className="flex flex-wrap gap-1" role="tablist" aria-label={label}>
      {tabs.map((tab, index) => {
        const active = tab.id === selected;
        const number = String(index + 1).padStart(2, '0');
        return (
          <button
            key={tab.id}
            type="button"
            className={`relative -mb-px cursor-pointer rounded-t-card px-3 py-2.5 font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember sm:px-5 ${active ? 'z-10 border border-line border-t-[3px] border-t-ember border-b-white bg-white text-ink hover:bg-white' : 'border border-line bg-cream text-muted'}`}
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(tab.id)}
          >
            <span className={`mr-2 font-display text-cap ${active ? 'text-ember' : 'text-muted'}`}>{number}</span>
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

const TABS = [
  ['catalog', 'Catalog'],
  ['dialogue', 'Dialogue'],
  ['placement', 'Placement'],
];

export function ProjectTabs({ mainTab, onSelect }) {
  return (
    <div className="mt-3 mb-4 flex gap-4 border-b border-line" role="tablist" aria-label="Project">
      {TABS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          className={`-mb-px cursor-pointer border-0 border-b-2 bg-transparent px-0.5 pt-2 pb-2.5 font-semibold ${mainTab === id ? 'border-ember text-ink' : 'border-transparent text-muted'}`}
          role="tab"
          aria-selected={mainTab === id}
          onClick={() => onSelect(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

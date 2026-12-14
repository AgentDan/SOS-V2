const TABS = [
  { id: 'products', label: 'Products', countKey: 'products' },
  { id: 'types', label: 'Types', countKey: 'types' },
  { id: 'kits', label: 'Kits', countKey: 'kits' },
  { id: 'models', label: '3D models', countKey: 'models' },
  { id: 'rooms', label: 'Rooms', countKey: 'rooms' },
];

export function CatalogTabs({ counts, section, onSelect }) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Catalog">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`min-h-9 cursor-pointer rounded-full px-3 font-semibold ${tab.id === section ? 'border border-charcoal bg-charcoal text-white' : 'border border-line-strong bg-white'}`}
          role="tab"
          aria-selected={tab.id === section}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label} <span>{counts?.[tab.countKey] ?? 0}</span>
        </button>
      ))}
    </div>
  );
}

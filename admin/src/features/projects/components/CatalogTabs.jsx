import { Tabs } from '../../../shared/ui/Tabs.jsx';

const TABS = [
  { id: 'products', label: 'Products', countKey: 'products' },
  { id: 'types', label: 'Types', countKey: 'types' },
  { id: 'environment', label: 'Environment' },
];

export function CatalogTabs({ counts, section, onSelect }) {
  const tabs = TABS.map((tab) => ({
    id: tab.id,
    label: tab.label,
    count: tab.countKey ? (counts?.[tab.countKey] ?? 0) : undefined,
  }));

  return <Tabs label="Catalog" tabs={tabs} selected={section} onSelect={onSelect} />;
}

import { FolderTabs } from '../../../shared/ui/FolderTabs.jsx';

const TABS = [
  { id: 'hub', label: 'Hub' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'dialogue', label: 'Dialogue' },
  { id: 'placement', label: 'Placement' },
  { id: 'journal', label: 'Journal' },
  { id: 'data', label: 'Data' },
];

export function defaultProjectTab(role) {
  return role === 'dev' ? 'hub' : 'catalog';
}

export function ProjectTabs({ mainTab, onSelect, showHub = false }) {
  const tabs = showHub ? TABS : TABS.filter((tab) => tab.id !== 'hub' && tab.id !== 'data');
  return <FolderTabs label="Project" tabs={tabs} selected={mainTab} onSelect={onSelect} />;
}

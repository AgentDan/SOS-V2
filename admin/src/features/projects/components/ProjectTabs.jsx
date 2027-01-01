import { FolderTabs } from '../../../shared/ui/FolderTabs.jsx';

const TABS = [
  { id: 'catalog', label: 'Catalog' },
  { id: 'dialogue', label: 'Dialogue' },
  { id: 'placement', label: 'Placement' },
  { id: 'journal', label: 'Journal' },
  { id: 'pult', label: 'Pult' },
];

export function ProjectTabs({ mainTab, onSelect, showPult = false }) {
  const tabs = showPult ? TABS : TABS.filter((tab) => tab.id !== 'pult');
  return <FolderTabs label="Project" tabs={tabs} selected={mainTab} onSelect={onSelect} />;
}

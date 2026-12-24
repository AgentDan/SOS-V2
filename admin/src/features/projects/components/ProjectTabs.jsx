import { FolderTabs } from '../../../shared/ui/FolderTabs.jsx';

const TABS = [
  { id: 'catalog', label: 'Catalog' },
  { id: 'dialogue', label: 'Dialogue' },
  { id: 'placement', label: 'Placement' },
  { id: 'journal', label: 'Journal' },
  { id: 'turns', label: 'Turns' },
];

export function ProjectTabs({ mainTab, onSelect }) {
  return <FolderTabs label="Project" tabs={TABS} selected={mainTab} onSelect={onSelect} />;
}

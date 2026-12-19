import { Field } from '../../../shared/ui/Field.jsx';
import { Menu, MenuItem } from '../../../shared/ui/Menu.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { filterProjects } from '../model/project.js';

export function ProjectSwitcher({ projects, currentId, query, onQuery, onSelect }) {
  const showSearch = projects.length > 5;
  const visible = filterProjects(projects, showSearch ? query : '');

  return (
    <Menu className="top-[calc(100%-8px)] left-0 min-w-[280px] p-2 text-ink" role="listbox" aria-label="Switch project">
      <p className="mx-2 mt-1 mb-2 text-cap font-semibold tracking-[0.08em] text-muted uppercase">Switch project</p>
      {showSearch ? (
        <Field id="project-find" label="Find a project" labelHidden className="mb-2">
          <TextInput
            id="project-find"
            type="search"
            className="w-full"
            placeholder="Find a project"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
          />
        </Field>
      ) : null}
      {visible.length ? (
        visible.map((project) => (
          <MenuItem
            key={project.id}
            role="option"
            aria-selected={project.id === currentId}
            active={project.id === currentId}
            className="flex w-full justify-between gap-3"
            onClick={() => onSelect(project.id)}
          >
            <span>{project.name}</span>
            <span className="text-ui text-muted">{project.counts?.products ?? 0} products</span>
          </MenuItem>
        ))
      ) : (
        <p className="px-3 py-2 text-ui text-muted">No projects match</p>
      )}
    </Menu>
  );
}

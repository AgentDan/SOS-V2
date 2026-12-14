import { filterProjects } from '../model/project.js';

export function ProjectSwitcher({ projects, currentId, query, onQuery, onSelect }) {
  const showSearch = projects.length > 5;
  const visible = filterProjects(projects, showSearch ? query : '');

  return (
    <div className="absolute top-[calc(100%-8px)] left-0 z-10 min-w-[280px] rounded-[14px] border border-line bg-white p-2 shadow-sm" role="listbox" aria-label="Switch project">
      <p className="mx-2 mt-1 mb-2 text-[11px] font-bold tracking-[0.08em] text-muted uppercase">Switch project</p>
      {showSearch ? (
        <label className="mb-2 block">
          <span className="sr-only">Find a project</span>
          <input
            id="project-find"
            type="search"
            className="h-11 w-full rounded-[10px] border border-line-strong px-3"
            placeholder="Find a project"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
          />
        </label>
      ) : null}
      {visible.length ? (
        visible.map((project) => (
          <button
            key={project.id}
            type="button"
            className={`flex w-full cursor-pointer justify-between gap-3 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left hover:bg-[#f6f1e6] ${project.id === currentId ? 'bg-[#f6f1e6]' : ''}`}
            role="option"
            aria-selected={project.id === currentId}
            onClick={() => onSelect(project.id)}
          >
            <span>{project.name}</span>
            <span className="text-[13px] text-muted">{project.products.length} products</span>
          </button>
        ))
      ) : (
        <p className="px-3 py-2 text-[13px] text-muted">No projects match</p>
      )}
    </div>
  );
}

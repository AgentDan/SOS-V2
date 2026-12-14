import { projectAbbreviation } from '../model/project.js';
import { ProjectSwitcher } from './ProjectSwitcher.jsx';

export function ProjectHeader({
  project,
  projects,
  renaming,
  renameValue,
  renameError,
  switcherOpen,
  switcherQuery,
  onToggleSwitcher,
  onSwitcherQuery,
  onSwitch,
  onRenameValue,
  onRenameSubmit,
  onRenameCancel,
  onNew,
  onRename,
  onDelete,
}) {
  return (
    <div className="mb-2 flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 gap-3">
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-charcoal font-bold text-white" aria-hidden="true">
          {projectAbbreviation(project.name)}
        </span>
        <div className="relative min-w-0">
          {renaming ? (
            <>
              <form className="flex items-center gap-2" onSubmit={onRenameSubmit}>
                <label className="sr-only" htmlFor="rename-name">
                  Project name
                </label>
                <input
                  id="rename-name"
                  value={renameValue}
                  className="h-11 rounded-[10px] border border-line-strong px-3"
                  maxLength={60}
                  autoFocus
                  onChange={(event) => onRenameValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      onRenameCancel();
                    }
                  }}
                />
                <button type="submit" className="h-10 cursor-pointer rounded-[10px] bg-ember px-3.5 font-semibold text-white">
                  Save
                </button>
                <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onRenameCancel}>
                  Cancel
                </button>
              </form>
              {renameError ? (
                <p className="mt-1.5 text-[13px] text-danger" role="alert">
                  {renameError}
                </p>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 font-display text-[28px] font-bold tracking-tight text-ink"
              aria-expanded={switcherOpen}
              aria-haspopup="listbox"
              onClick={onToggleSwitcher}
            >
              <span>{project.name}</span>
              <svg className="size-3.5" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          )}
          <p className="mt-0.5 text-[13px] text-muted">{project.changedLabel}</p>
          {switcherOpen ? (
            <ProjectSwitcher
              projects={projects}
              currentId={project.id}
              query={switcherQuery}
              onQuery={onSwitcherQuery}
              onSelect={onSwitch}
            />
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onNew}>
          + New project
        </button>
        <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onRename}>
          Rename
        </button>
        <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-danger bg-white px-3.5 font-semibold text-danger" onClick={onDelete}>
          Delete
        </button>
      </div>
    </div>
  );
}

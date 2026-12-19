import { Button } from '../../../shared/ui/Button.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { FrameBand } from '../../../shared/ui/FrameBand.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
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
  onLoad,
  onExport,
  onRename,
  onDelete,
  loadingProject = false,
  exporting = false,
}) {
  return (
    <FrameBand>
      <div className="relative min-w-0">
        <p className="m-0 text-cap font-semibold tracking-[0.08em] text-rail-muted uppercase">Project</p>
        {renaming ? (
          <>
            <form className="flex items-center gap-2 text-ink" onSubmit={onRenameSubmit}>
              <Field id="rename-name" label="Project name" labelHidden>
                  <TextInput
                    id="rename-name"
                    className="text-ink"
                    value={renameValue}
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
              </Field>
              <Button type="submit">Save</Button>
              <Button kind="secondary" onDark onClick={onRenameCancel}>
                Cancel
              </Button>
            </form>
            {renameError ? (
              <p className="mt-1.5 text-ui text-danger-line" role="alert">
                {renameError}
              </p>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 font-display text-xl font-semibold text-white"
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
        <p className="mt-0.5 text-cap text-rail-muted">{project.changedLabel}</p>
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
      <div className="flex flex-wrap gap-2">
        <Button onClick={onNew}>
          + New project
        </Button>
        <Button kind="secondary" onDark disabled={loadingProject} onClick={onLoad}>
          {loadingProject ? 'Loading…' : 'Load project'}
        </Button>
        <Button kind="secondary" onDark disabled={exporting} onClick={onExport}>
          {exporting ? 'Exporting…' : 'Export project'}
        </Button>
        <Button kind="secondary" onDark onClick={onRename}>
          Rename
        </Button>
        <Button kind="danger" onDark onClick={onDelete}>
          Delete
        </Button>
      </div>
    </FrameBand>
  );
}

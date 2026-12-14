import { Button } from '../../../shared/ui/Button.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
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
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-charcoal font-semibold text-white" aria-hidden="true">
          {projectAbbreviation(project.name)}
        </span>
        <div className="relative min-w-0">
          {renaming ? (
            <>
              <form className="flex items-center gap-2" onSubmit={onRenameSubmit}>
                <Field id="rename-name" label="Project name" labelHidden>
                  <TextInput
                    id="rename-name"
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
                <Button kind="secondary" onClick={onRenameCancel}>
                  Cancel
                </Button>
              </form>
              {renameError ? (
                <p className="mt-1.5 text-ui text-danger" role="alert">
                  {renameError}
                </p>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 font-display text-2xl font-semibold tracking-tight text-ink"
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
          <p className="mt-0.5 text-ui text-muted">{project.changedLabel}</p>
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
        <Button kind="secondary" onClick={onNew}>
          + New project
        </Button>
        <Button kind="secondary" onClick={onRename}>
          Rename
        </Button>
        <Button kind="danger" onClick={onDelete}>
          Delete
        </Button>
      </div>
    </div>
  );
}

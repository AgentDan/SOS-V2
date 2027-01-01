import { Button } from '../../../shared/ui/Button.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { FrameBand } from '../../../shared/ui/FrameBand.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { ProjectActionsMenu } from './ProjectActionsMenu.jsx';
import { ProjectSwitcher } from './ProjectSwitcher.jsx';

export function ProjectHeader({
  project,
  projects,
  renaming,
  renameValue,
  renameError,
  switcherOpen,
  switcherQuery,
  switcherRef,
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
  compact = false,
}) {
  return (
    <FrameBand className={compact ? 'py-2' : ''}>
      <div ref={switcherRef} className="relative min-w-0">
        {compact ? null : (
          <p className="m-0 text-cap font-semibold tracking-[0.08em] text-rail-muted uppercase">Project</p>
        )}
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
            className={`inline-flex cursor-pointer items-center gap-2 rounded-ctl border-0 bg-transparent p-0 font-display font-semibold text-white hover:text-rail-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${compact ? 'text-ui' : 'text-xl'}`}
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
        {compact ? null : (
          <p className="mt-0.5 text-cap text-rail-muted">{project.changedLabel}</p>
        )}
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
      <ProjectActionsMenu
        renaming={renaming}
        loadingProject={loadingProject}
        exporting={exporting}
        onNew={onNew}
        onLoad={onLoad}
        onExport={onExport}
        onRename={onRename}
        onDelete={onDelete}
      />
    </FrameBand>
  );
}

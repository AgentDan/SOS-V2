import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { TextInput, controlClassName } from '../../../shared/ui/TextInput.jsx';

export function NewProjectDialog({
  projects,
  name,
  mode,
  copyFromId,
  error,
  onName,
  onMode,
  onCopyFrom,
  onCreate,
  onClose,
}) {
  return (
    <Dialog title="New project" onClose={onClose}>
      <Field id="new-project-name" label="Project name" error={error} hint="You can rename it any time.">
        <TextInput
          id="new-project-name"
          value={name}
          maxLength={60}
          placeholder="For example: Studio Pro"
          autoFocus
          onChange={(event) => onName(event.target.value)}
        />
      </Field>
      <fieldset className="mt-3 border-0 p-0">
        <legend>Start from</legend>
        <label className={`mt-2 flex gap-2.5 rounded-ctl border p-2.5 ${mode === 'empty' ? 'border-ember bg-orange-soft' : 'border-line-strong'}`}>
          <input type="radio" name="start-from" value="empty" checked={mode === 'empty'} onChange={() => onMode('empty')} />
          <span className="flex flex-col gap-0.5">
            <strong className="font-semibold">Empty project</strong>
            <small className="text-muted">A clean catalog: add types, models and kits yourself</small>
          </span>
        </label>
        <label className={`mt-2 flex gap-2.5 rounded-ctl border p-2.5 ${mode === 'copy' ? 'border-ember bg-orange-soft' : 'border-line-strong'}`}>
          <input type="radio" name="start-from" value="copy" checked={mode === 'copy'} onChange={() => onMode('copy')} />
          <span className="flex flex-col gap-0.5">
            <strong className="font-semibold">Copy of another project</strong>
            <small className="text-muted">Takes its whole catalog as a starting point</small>
          </span>
        </label>
        {mode === 'copy' ? (
          <Field id="copy-from" label="Project to copy" labelHidden className="mt-2">
            <select id="copy-from" className={`${controlClassName()} w-full`} value={copyFromId} onChange={(event) => onCopyFrom(event.target.value)}>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
      </fieldset>
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={onCreate}>Create project</Button>
      </div>
    </Dialog>
  );
}

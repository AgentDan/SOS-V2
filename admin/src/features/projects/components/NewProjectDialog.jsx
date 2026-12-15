import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';

export function NewProjectDialog({
  name,
  error,
  onName,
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
        <label className="mt-2 flex gap-2.5 rounded-ctl border border-ember bg-orange-soft p-2.5">
          <input type="radio" name="start-from" value="empty" checked onChange={() => {}} />
          <span className="flex flex-col gap-0.5">
            <strong className="font-semibold">Empty project</strong>
            <small className="text-muted">A clean catalog: add types, models and kits yourself</small>
          </span>
        </label>
        <label className="mt-2 flex gap-2.5 rounded-ctl border border-line-strong p-2.5 opacity-60">
          <input type="radio" name="start-from" value="copy" disabled />
          <span className="flex flex-col gap-0.5">
            <strong className="font-semibold">Copy of another project</strong>
            <small className="text-muted">Coming soon</small>
          </span>
        </label>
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

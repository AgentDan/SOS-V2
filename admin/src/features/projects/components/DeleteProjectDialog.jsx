import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';

export function DeleteProjectDialog({ project, typed, onTyped, onConfirm, onClose }) {
  const enabled = typed === project.name;
  const counts = project.counts || {};
  return (
    <Dialog title={`Delete project ${project.name}?`} onClose={onClose}>
      <p>The whole catalog of this project is deleted with it. This cannot be undone.</p>
      <ul className="my-3 grid list-none grid-cols-3 gap-1.5 rounded-ctl bg-danger-soft p-2.5 sm:grid-cols-5">
        <li>
          <strong className="font-semibold">{counts.products || 0}</strong>
          <span>products</span>
        </li>
        <li>
          <strong className="font-semibold">{counts.types || 0}</strong>
          <span>types</span>
        </li>
        <li>
          <strong className="font-semibold">{counts.kits || 0}</strong>
          <span>kits</span>
        </li>
        <li>
          <strong className="font-semibold">{counts.models || 0}</strong>
          <span>3D models</span>
        </li>
        <li>
          <strong className="font-semibold">{counts.rooms || 0}</strong>
          <span>rooms</span>
        </li>
      </ul>
      <p className="mb-3 rounded-lg bg-amber-soft px-2.5 py-2 text-amber-ink">Clients assigned to this project lose access to it.</p>
      <Field id="delete-confirm" label={`Type "${project.name}" to confirm`}>
        <TextInput
          id="delete-confirm"
          value={typed}
          autoComplete="off"
          autoFocus
          onChange={(event) => onTyped(event.target.value)}
        />
      </Field>
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          kind="danger"
          className="border-transparent bg-danger text-white disabled:bg-danger-line disabled:text-white"
          disabled={!enabled}
          onClick={onConfirm}
        >
          Delete project
        </Button>
      </div>
    </Dialog>
  );
}

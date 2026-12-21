import { Button } from '../../../../shared/ui/Button.jsx';
import { ConfirmDeleteDialog } from '../../../../shared/ui/ConfirmDeleteDialog.jsx';
import { Dialog } from '../../../../shared/ui/Dialog.jsx';
import { Field } from '../../../../shared/ui/Field.jsx';
import { LangField } from '../../../../shared/ui/LangField.jsx';
import { Select } from '../../../../shared/ui/Select.jsx';
import { TextInput } from '../../../../shared/ui/TextInput.jsx';
import { langErrorMap, PHASES } from '../../model/dialogue.js';

export function DialogueDialogs({
  dialog,
  selected,
  addId,
  addText,
  addPhase,
  addErrors,
  adding,
  deleteError,
  deleting,
  onClose,
  onAddId,
  onAddText,
  onAddPhase,
  onSubmitAdd,
  onSubmitDelete,
  onDiscard,
}) {
  if (dialog === 'add') {
    return (
      <Dialog title="Add question" onClose={onClose}>
        <div className="grid gap-3">
          <Field id="dialogue-add-id" label="Code" error={addErrors.id}>
            <TextInput
              id="dialogue-add-id"
              className="w-full"
              value={addId}
              onChange={(event) => onAddId(event.target.value)}
            />
          </Field>
          <LangField
            id="dialogue-add-text"
            label="Question text"
            required
            multiline
            maxLength={300}
            value={addText}
            errors={langErrorMap(addErrors, 'text')}
            onChange={onAddText}
          />
          <Field id="dialogue-add-phase" label="Phase" error={addErrors.phase}>
            <Select
              id="dialogue-add-phase"
              className="w-full"
              value={addPhase}
              onChange={(event) => onAddPhase(event.target.value)}
            >
              {PHASES.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="mt-4 flex gap-2">
          <Button kind="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={adding} onClick={onSubmitAdd}>{adding ? 'Adding…' : 'Add question'}</Button>
        </div>
      </Dialog>
    );
  }

  if (dialog === 'delete' && selected) {
    return (
      <ConfirmDeleteDialog
        title={`Delete ${selected.id}?`}
        message={`Delete ${selected.id}? This cannot be undone.`}
        confirmValue={selected.id}
        actionLabel="Delete question"
        error={deleteError}
        busy={deleting}
        onConfirm={onSubmitDelete}
        onClose={onClose}
      />
    );
  }

  if (dialog === 'discard') {
    return (
      <Dialog title="Discard changes?" onClose={onClose}>
        <div className="mt-4 flex gap-2">
          <Button kind="secondary" onClick={onClose}>Keep editing</Button>
          <Button onClick={onDiscard}>Discard</Button>
        </div>
      </Dialog>
    );
  }

  return null;
}

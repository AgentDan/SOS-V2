import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../../../shared/ui/Button.jsx';
import { Dialog } from '../../../../shared/ui/Dialog.jsx';
import { Field } from '../../../../shared/ui/Field.jsx';
import { FilterChips } from '../../../../shared/ui/FilterChips.jsx';
import { Select } from '../../../../shared/ui/Select.jsx';
import { TextInput } from '../../../../shared/ui/TextInput.jsx';
import { useDialogue } from '../../hooks/useDialogue.js';
import { useProductList } from '../../hooks/useProductList.js';
import {
  cardErrors,
  cardFromQuestion,
  cardsEqual,
  comesFrom,
  createQuestionError,
  filterQuestions,
  goesTo,
  groupedQuestions,
  hasCheckWarning,
  newAnswer,
  PHASES,
  phaseCounts,
  questionChecks,
  questionsWithDraft,
  saveBody,
  usedPhaseCount,
} from '../../model/dialogue.js';
import { QuestionCard } from './QuestionCard.jsx';
import { QuestionList } from './QuestionList.jsx';

function firstListedId(questions) {
  return groupedQuestions(questions)[0]?.questions[0]?.id || questions[0]?.id || null;
}

export function DialoguePanel({ projectId }) {
  const list = useDialogue(projectId);
  const catalog = useProductList(projectId);
  const productsForChecks = catalog.loading || catalog.error ? null : catalog.products;
  const [query, setQuery] = useState('');
  const [phase, setPhase] = useState('all');
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [pendingId, setPendingId] = useState(null);
  const [addId, setAddId] = useState('');
  const [addText, setAddText] = useState('');
  const [addPhase, setAddPhase] = useState('situation');
  const [addErrors, setAddErrors] = useState({});
  const [adding, setAdding] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const selected = list.questions.find((question) => question.id === list.selectedId) || null;
  const dirty = Boolean(draft && selected && !cardsEqual(draft, selected));
  const liveQuestions = questionsWithDraft(list.questions, dirty ? draft : selected);
  const visible = filterQuestions(list.questions, { query, phase });
  const chips = [
    { id: 'all', label: 'All', count: list.questions.length },
    ...phaseCounts(list.questions),
  ];
  const groups = groupedQuestions(visible).map((group) => ({
    ...group,
    questions: group.questions.map((question) => {
      const live = liveQuestions.find((item) => item.id === question.id) || question;
      return { ...question, hasRemark: hasCheckWarning(live, liveQuestions, productsForChecks) };
    }),
  }));

  useEffect(() => {
    if (!list.selectedId && list.questions.length) {
      list.setSelectedId(firstListedId(list.questions));
    }
  }, [list.selectedId, list.questions, list.setSelectedId]);

  useEffect(() => {
    if (!selected) {
      setDraft(null);
      return;
    }
    setDraft(cardFromQuestion(selected));
    setErrors({});
    setSaved(false);
  }, [selected?.id]);

  const checks = useMemo(() => {
    if (!draft) return [];
    return questionChecks(draft, liveQuestions, productsForChecks);
  }, [draft, liveQuestions, productsForChecks]);

  function markEdited(next) {
    setDraft(next);
    setSaved(false);
    setErrors({});
  }

  function requestSelect(id) {
    if (id === list.selectedId) return;
    if (dirty) {
      setPendingId(id);
      setDialog('discard');
      return;
    }
    list.setSelectedId(id);
  }

  function openAdd() {
    setAddId('');
    setAddText('');
    setAddPhase('situation');
    setAddErrors({});
    setDialog('add');
  }

  async function submitAdd() {
    const nextErrors = createQuestionError({ id: addId, text: addText, phase: addPhase });
    if (Object.keys(nextErrors).length) {
      setAddErrors(nextErrors);
      return;
    }
    setAdding(true);
    setAddErrors({});
    try {
      await list.create({ id: addId.trim(), text: addText.trim(), phase: addPhase });
      setDialog(null);
    } catch (err) {
      const field = err.data?.field;
      if (field) setAddErrors({ [field]: err.message });
      else setAddErrors({ id: err.message || 'Could not add the question' });
    } finally {
      setAdding(false);
    }
  }

  async function submitSave() {
    if (!draft) return;
    const nextErrors = cardErrors(draft, list.questions);
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      const savedQuestion = await list.save(draft.id, saveBody(draft));
      setDraft(cardFromQuestion(savedQuestion));
      setSaved(true);
    } catch (err) {
      const field = err.data?.field;
      if (field) setErrors({ [field]: err.message });
      else setErrors({ text: err.message || 'Could not save the question' });
    } finally {
      setSaving(false);
    }
  }

  async function submitDelete() {
    if (!selected) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await list.remove(selected.id);
      setDialog(null);
    } catch (err) {
      setDeleteError(err.message || 'Could not delete the question');
    } finally {
      setDeleting(false);
    }
  }

  if (list.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (list.error) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{list.error}</p>
        <Button kind="secondary" onClick={() => list.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-2">
          <h2 className="m-0 font-display text-xl font-semibold">Questionnaire</h2>
          <p className="m-0 text-ui text-muted">
            {list.questions.length} questions · {usedPhaseCount(list.questions)} phases
          </p>
        </div>
        <Button onClick={openAdd}>+ Add question</Button>
      </div>

      {list.questions.length ? (
        <>
          <div className="mb-3.5">
            <Field id="dialogue-search" label="Search questions" labelHidden className="max-w-sm">
              <TextInput
                id="dialogue-search"
                type="search"
                className="w-full"
                placeholder="Search questions"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </Field>
          </div>
          <div className="mb-3.5">
            <FilterChips
              label="Filter by phase"
              items={chips}
              selected={phase}
              onSelect={setPhase}
            />
          </div>
          {visible.length ? (
            <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
              <QuestionList
                phases={groups}
                selectedId={list.selectedId}
                onSelect={requestSelect}
              />
              {draft ? (
                <QuestionCard
                  card={draft}
                  questions={list.questions}
                  comesFrom={comesFrom(draft.id, liveQuestions)}
                  goesTo={goesTo(draft)}
                  checks={checks}
                  products={catalog.products}
                  errors={errors}
                  dirty={dirty}
                  saving={saving}
                  saved={saved}
                  onChange={markEdited}
                  onAddAnswer={() => markEdited({ ...draft, answers: [...draft.answers, newAnswer(draft.answers)] })}
                  onDeleteAnswer={(index) => markEdited({
                    ...draft,
                    answers: draft.answers.filter((_, itemIndex) => itemIndex !== index),
                  })}
                  onSave={submitSave}
                  onDiscard={() => {
                    setDraft(cardFromQuestion(selected));
                    setErrors({});
                    setSaved(false);
                  }}
                  onDelete={() => {
                    setDeleteError('');
                    setDialog('delete');
                  }}
                />
              ) : null}
            </div>
          ) : (
            <p className="text-ui text-muted">No questions found</p>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="m-0 text-ui text-muted">No questions yet</p>
          <Button onClick={openAdd}>+ Add question</Button>
        </div>
      )}

      {dialog === 'add' ? (
        <Dialog title="Add question" onClose={() => setDialog(null)}>
          <div className="grid gap-3">
            <Field id="dialogue-add-id" label="Code" error={addErrors.id}>
              <TextInput
                id="dialogue-add-id"
                className="w-full"
                value={addId}
                onChange={(event) => setAddId(event.target.value)}
              />
            </Field>
            <Field id="dialogue-add-text" label="Question text" error={addErrors.text}>
              <TextInput
                id="dialogue-add-text"
                className="w-full"
                value={addText}
                onChange={(event) => setAddText(event.target.value)}
              />
            </Field>
            <Field id="dialogue-add-phase" label="Phase" error={addErrors.phase}>
              <Select
                id="dialogue-add-phase"
                className="w-full"
                value={addPhase}
                onChange={(event) => setAddPhase(event.target.value)}
              >
                {PHASES.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-4 flex gap-2">
            <Button kind="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button disabled={adding} onClick={submitAdd}>{adding ? 'Adding…' : 'Add question'}</Button>
          </div>
        </Dialog>
      ) : null}

      {dialog === 'delete' && selected ? (
        <Dialog title={`Delete ${selected.id}?`} onClose={() => setDialog(null)}>
          <p>Delete {selected.id}?</p>
          {deleteError ? <p className="mt-3 text-danger" role="alert">{deleteError}</p> : null}
          <div className="mt-4 flex gap-2">
            <Button kind="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button kind="danger" disabled={deleting} onClick={submitDelete}>Delete question</Button>
          </div>
        </Dialog>
      ) : null}

      {dialog === 'discard' ? (
        <Dialog title="Discard changes?" onClose={() => setDialog(null)}>
          <div className="mt-4 flex gap-2">
            <Button kind="secondary" onClick={() => setDialog(null)}>Keep editing</Button>
            <Button
              onClick={() => {
                list.setSelectedId(pendingId);
                setPendingId(null);
                setDialog(null);
              }}
            >
              Discard
            </Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

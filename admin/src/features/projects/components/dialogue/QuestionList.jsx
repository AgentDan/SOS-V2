import { Card } from '../../../../shared/ui/Card.jsx';
import { Pill } from '../../../../shared/ui/Pill.jsx';

function questionsInPhase(questions, phaseId) {
  return questions.filter((question) => question.phase === phaseId);
}

export function QuestionList({ phases, questions, selectedId }) {
  return (
    <Card as="aside" className="flex max-h-[70vh] min-w-0 flex-col overflow-hidden p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)]" aria-label="Questions">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {phases.map((phase) => {
          const rows = questionsInPhase(questions, phase.id);
          return (
            <section key={phase.id} className="mb-3 last:mb-0">
              <h3 className="m-0 px-2 pb-1 text-cap font-semibold tracking-wide text-muted uppercase">
                {phase.label}
              </h3>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {rows.map((question) => {
                  const selected = question.id === selectedId;
                  return (
                    <li key={question.id}>
                      <button
                        type="button"
                        aria-current={selected ? 'true' : undefined}
                        className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-ctl border-0 px-2 py-2 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${selected ? 'bg-sand shadow-[inset_3px_0_0_var(--color-ember)]' : 'bg-transparent'}`}
                      >
                        <span className="min-w-0">
                          <span className="block font-mono text-ui font-semibold">{question.id}</span>
                          <span className="block truncate text-ui text-muted">{question.title}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {question.hasRemark ? (
                            <span
                              className="inline-block size-2 rounded-full bg-orange"
                              role="img"
                              aria-label="Has a check warning"
                            />
                          ) : null}
                          <Pill>{question.answerForm}</Pill>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </Card>
  );
}

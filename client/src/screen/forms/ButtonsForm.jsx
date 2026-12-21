import { choiceClass } from '../../ui/choice.js';

export function ButtonsForm({ question, onAnswer }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={question.text}>
      {(question.options || []).map((option) => (
        <button
          key={option.id}
          type="button"
          className={choiceClass()}
          onClick={() => onAnswer(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

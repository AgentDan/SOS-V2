import { selectedClass } from './Picture.jsx';

export function ButtonsForm({ question, onAnswer }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={question.text}>
      {(question.options || []).map((option) => (
        <button
          key={option.id}
          type="button"
          className={`h-12 min-w-12 cursor-pointer rounded-full border px-4 text-sm ${selectedClass(false)}`}
          onClick={() => onAnswer(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

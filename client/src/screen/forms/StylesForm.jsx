import { Picture, selectedClass } from './Picture.jsx';

export function StylesForm({ question, onAnswer }) {
  return (
    <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={question.text}>
      {(question.options || []).map((option) => (
        <button
          key={option.id}
          type="button"
          className={`cursor-pointer rounded-xl border p-2 text-center ${selectedClass(false)}`}
          onClick={() => onAnswer(option.id)}
        >
          <Picture image={option.image} label={option.label} />
          <div className="mt-2 text-xs">{option.label}</div>
        </button>
      ))}
    </div>
  );
}

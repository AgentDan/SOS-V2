import { Picture, selectedClass } from './Picture.jsx';

export function CatalogForm({ question, onAnswer }) {
  return (
    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label={question.text}>
      {(question.options || []).map((option) => (
        <button
          key={option.id}
          type="button"
          className={`cursor-pointer rounded-xl border p-2 text-left ${selectedClass(false)}`}
          onClick={() => onAnswer(option.id)}
        >
          <Picture image={option.image} label={option.label} />
          <div className="mt-2 text-sm font-medium">{option.label}</div>
          {option.sub ? <div className="text-xs text-[#3d4d58]">{option.sub}</div> : null}
        </button>
      ))}
    </div>
  );
}

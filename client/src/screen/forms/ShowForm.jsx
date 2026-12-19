export function ShowForm({ question, yesLabel, changeLabel, onAnswer }) {
  return (
    <div className="mt-3" role="group" aria-label={question.text}>
      <ul className="flex flex-col gap-2">
        {(question.summary || []).map((line, index) => (
          <li key={`${index}-${line.text}`} className="flex items-start gap-2 text-sm">
            <span className="mt-0.5 text-[#2f7d4a]" aria-hidden="true">✓</span>
            <span>{line.text}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="cursor-pointer rounded-[10px] bg-[#4d6b7c] px-3.5 py-2 text-sm text-[#f7fbfc]"
          onClick={() => onAnswer('yes')}
        >
          {yesLabel}
        </button>
        <button
          type="button"
          className="cursor-pointer rounded-[10px] border border-[#c5d3dc] bg-[#e7eef3] px-3.5 py-2 text-sm text-[#2d4250]"
          onClick={() => onAnswer('change')}
        >
          {changeLabel}
        </button>
      </div>
    </div>
  );
}

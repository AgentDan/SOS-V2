import { Button } from '../../ui/Button.jsx';

export function ShowForm({ question, yesLabel, changeLabel, onAnswer }) {
  return (
    <div className="mt-3" role="group" aria-label={question.text}>
      <ul className="flex flex-col gap-2">
        {(question.summary || []).map((line, index) => (
          <li key={`${index}-${line.text}`} className="flex items-start gap-2 text-sm">
            <span className="mt-0.5 text-ok" aria-hidden="true">✓</span>
            <span>{line.text}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => onAnswer('yes')}>{yesLabel}</Button>
        <Button kind="secondary" onClick={() => onAnswer('change')}>{changeLabel}</Button>
      </div>
    </div>
  );
}

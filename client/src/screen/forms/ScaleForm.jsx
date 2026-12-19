import { useState } from 'react';
import { DoneButton } from './DoneButton.jsx';
import { selectedClass } from './Picture.jsx';

export function ScaleForm({ question, doneLabel, onAnswer }) {
  const options = question.options || [];
  const [value, setValue] = useState(null);
  const startCaption = options[0]?.label || '';
  const endCaption = options[options.length - 1]?.label || '';

  return (
    <div className="mt-3" role="group" aria-label={question.text}>
      <div
        className="flex items-center justify-between gap-2"
        role="slider"
        tabIndex={0}
        aria-valuemin={1}
        aria-valuemax={5}
        aria-valuenow={value ?? 1}
        aria-label={question.text}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
            event.preventDefault();
            setValue((current) => Math.min(5, (current || 0) + 1));
          }
          if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
            event.preventDefault();
            setValue((current) => Math.max(1, (current || 2) - 1));
          }
        }}
      >
        {[1, 2, 3, 4, 5].map((number) => (
          <button
            key={number}
            type="button"
            aria-pressed={value === number}
            className={`h-10 w-10 cursor-pointer rounded-full border text-sm ${selectedClass(value === number)}`}
            onClick={() => setValue(number)}
          >
            {number}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-[#3d4d58]">
        <span>{startCaption}</span>
        <span>{endCaption}</span>
      </div>
      <DoneButton label={doneLabel} disabled={value == null} onClick={() => onAnswer(value)} />
    </div>
  );
}

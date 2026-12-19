import { useState } from 'react';
import { toggleChip } from '../forms.js';
import { DoneButton } from './DoneButton.jsx';
import { selectedClass } from './Picture.jsx';

export function ChipsForm({ question, doneLabel, onAnswer }) {
  const [selected, setSelected] = useState([]);

  return (
    <div className="mt-3" role="group" aria-label={question.text}>
      <div className="flex flex-wrap gap-2">
        {(question.options || []).map((option) => {
          const on = selected.includes(option.id);
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={on}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${selectedClass(on)}`}
              onClick={() => setSelected((current) => toggleChip(current, option.id))}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <DoneButton label={doneLabel} onClick={() => onAnswer(selected)} />
    </div>
  );
}

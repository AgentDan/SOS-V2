import { useState } from 'react';
import { choiceClass } from '../../ui/choice.js';
import { toggleChip } from '../forms.js';
import { DoneButton } from './DoneButton.jsx';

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
              className={choiceClass({ selected: on })}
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

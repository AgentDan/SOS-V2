import { useState } from 'react';
import { moveUp } from '../forms.js';
import { DoneButton } from './DoneButton.jsx';
import { selectedClass } from './Picture.jsx';

export function RankForm({ question, doneLabel, onAnswer }) {
  const options = question.options || [];
  const byId = Object.fromEntries(options.map((option) => [option.id, option]));
  const [order, setOrder] = useState(() => options.map((option) => option.id));

  return (
    <div className="mt-3" role="group" aria-label={question.text}>
      <ol className="flex flex-col gap-2">
        {order.map((id, index) => {
          const option = byId[id];
          return (
            <li key={id}>
              <button
                type="button"
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm ${selectedClass(false)}`}
                onClick={() => setOrder((current) => moveUp(current, id))}
              >
                <span className="w-5 text-[#3d4d58]">{index + 1}</span>
                <span>{option?.label || id}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <DoneButton label={doneLabel} onClick={() => onAnswer(order)} />
    </div>
  );
}

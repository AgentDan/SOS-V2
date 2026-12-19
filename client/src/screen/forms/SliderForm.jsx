import { useState } from 'react';
import { DoneButton } from './DoneButton.jsx';

export function SliderForm({ question, doneLabel, onAnswer, onValue }) {
  const slider = question.slider || { min: 0, max: 10, step: 1, def: 0, unit: '' };
  const [value, setValue] = useState(slider.def);

  function change(next) {
    const number = Number(next);
    setValue(number);
    onValue?.(number);
  }

  return (
    <div className="mt-3" role="group" aria-label={question.text}>
      <input
        type="range"
        min={slider.min}
        max={slider.max}
        step={slider.step}
        value={value}
        aria-valuemin={slider.min}
        aria-valuemax={slider.max}
        aria-valuenow={value}
        aria-label={question.text}
        className="w-full accent-[#4d6b7c]"
        onChange={(event) => change(event.target.value)}
      />
      <DoneButton label={doneLabel} onClick={() => onAnswer(value)} />
    </div>
  );
}

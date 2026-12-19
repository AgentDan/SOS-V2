import { useState } from 'react';
import { ButtonsForm } from './forms/ButtonsForm.jsx';
import { CatalogForm } from './forms/CatalogForm.jsx';
import { ChipsForm } from './forms/ChipsForm.jsx';
import { CompareForm } from './forms/CompareForm.jsx';
import { RankForm } from './forms/RankForm.jsx';
import { ScaleForm } from './forms/ScaleForm.jsx';
import { ShowForm } from './forms/ShowForm.jsx';
import { SliderForm } from './forms/SliderForm.jsx';
import { StylesForm } from './forms/StylesForm.jsx';

export function AnswerPanel({ question, copy, onAnswer }) {
  const [sliderValue, setSliderValue] = useState(question?.slider?.def ?? null);

  if (!question) return null;

  const unit = question.slider?.unit ? ` ${question.slider.unit}` : '';
  const title = question.form === 'slider' && sliderValue != null
    ? `${question.text} ${sliderValue}${unit}`
    : question.text;

  return (
    <div className="pointer-events-auto w-[min(470px,calc(100vw-24px))] max-h-[55vh] overflow-y-auto rounded-xl border border-[#d3dee6] bg-white p-3 shadow-sm">
      <p className="text-sm font-medium leading-5">{title}</p>
      {question.form === 'buttons' ? <ButtonsForm question={question} onAnswer={onAnswer} /> : null}
      {question.form === 'slider' ? (
        <SliderForm
          question={question}
          doneLabel={copy.done}
          onAnswer={onAnswer}
          onValue={setSliderValue}
        />
      ) : null}
      {question.form === 'catalog' ? <CatalogForm question={question} onAnswer={onAnswer} /> : null}
      {question.form === 'compare' ? <CompareForm question={question} onAnswer={onAnswer} /> : null}
      {question.form === 'styles' ? <StylesForm question={question} onAnswer={onAnswer} /> : null}
      {question.form === 'chips' ? <ChipsForm question={question} doneLabel={copy.done} onAnswer={onAnswer} /> : null}
      {question.form === 'scale' ? <ScaleForm question={question} doneLabel={copy.done} onAnswer={onAnswer} /> : null}
      {question.form === 'rank' ? <RankForm question={question} doneLabel={copy.done} onAnswer={onAnswer} /> : null}
      {question.form === 'show' ? (
        <ShowForm
          question={question}
          yesLabel={copy.showYes}
          changeLabel={copy.showChange}
          onAnswer={onAnswer}
        />
      ) : null}
    </div>
  );
}

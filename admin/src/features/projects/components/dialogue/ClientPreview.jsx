import { pick } from '../../../../shared/lang.js';

export function ClientPreview({ text, answers, freeText }) {
  return (
    <div className="mx-auto w-full max-w-xs rounded-card border border-line-strong bg-cream p-4" aria-label="Client preview">
      <p className="m-0 font-semibold">{pick(text, 'ru')}</p>
      <ul className="mt-3 mb-0 flex list-none flex-col gap-2 p-0">
        {answers.map((answer) => (
          <li key={answer.id}>
            <span className="flex min-h-10 items-center justify-center rounded-ctl border border-line-strong bg-white px-3 text-center font-semibold">
              {pick(answer.label, 'ru')}
            </span>
          </li>
        ))}
      </ul>
      {freeText ? (
        <p className="mt-3 mb-0 text-ui text-muted">Or write in your own words…</p>
      ) : null}
    </div>
  );
}

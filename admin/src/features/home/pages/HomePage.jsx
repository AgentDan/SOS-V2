import { SAMPLE_HOME } from '../model.js';

function SampleRows({ rows }) {
  return (
    <ul className="m-0 list-none p-0">
      {rows.map((row) => (
        <li className="flex justify-between gap-3 border-t border-line py-3" key={row.title}>
          <span className="font-medium">{row.title}</span>
          <span className="text-[13px] text-muted">{row.meta}</span>
        </li>
      ))}
    </ul>
  );
}

export function HomePage() {
  return (
    <>
      <h1 className="mb-2 font-display text-[32px] font-bold tracking-tight">Home</h1>
      <p className="mb-6 text-muted">{SAMPLE_HOME.explanation}</p>
      <section className="mb-4 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Catalog totals">
        {SAMPLE_HOME.tiles.map((tile) => (
          <article className="rounded-[14px] border border-line bg-white px-4 py-4 shadow-[0_1px_0_rgba(30,31,34,0.02)]" key={tile.label}>
            <p className="mb-2 text-[13px] font-medium text-muted">{tile.label}</p>
            <p className="m-0 font-display text-[28px] font-semibold">{tile.value}</p>
          </article>
        ))}
      </section>
      <section className="grid gap-3.5 lg:grid-cols-2">
        <article className="rounded-[14px] border border-line bg-white p-4.5 shadow-[0_1px_0_rgba(30,31,34,0.02)]">
          <h2 className="mb-3 font-display text-base font-semibold">Awaiting publication</h2>
          <SampleRows rows={SAMPLE_HOME.awaitingPublication} />
        </article>
        <article className="rounded-[14px] border border-line bg-white p-4.5 shadow-[0_1px_0_rgba(30,31,34,0.02)]">
          <h2 className="mb-3 font-display text-base font-semibold">Data gaps</h2>
          <SampleRows rows={SAMPLE_HOME.dataGaps} />
        </article>
      </section>
    </>
  );
}

import { Pill } from '../../../../shared/ui/Pill.jsx';

export function ChecksCard({ checks }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {checks.map((check) => (
        <li key={check.id} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{check.label}</span>
            <Pill tone={check.status === 'warning' ? 'warn' : 'ok'}>
              {check.status === 'warning' ? 'warning' : 'ok'}
            </Pill>
          </div>
          {check.details?.length ? (
            <ul className="m-0 list-none p-0 text-ui text-muted">
              {check.details.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

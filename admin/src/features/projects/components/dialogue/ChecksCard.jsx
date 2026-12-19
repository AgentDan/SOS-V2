import { Pill } from '../../../../shared/ui/Pill.jsx';

export function ChecksCard({ checks }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {checks.map((check) => (
        <li key={check.id} className="flex flex-wrap items-center justify-between gap-2">
          <span>{check.label}</span>
          <Pill tone={check.status === 'warning' ? 'warn' : 'ok'}>
            {check.status === 'warning' ? 'warning' : 'ok'}
          </Pill>
        </li>
      ))}
    </ul>
  );
}

import { Button } from '../../../shared/ui/Button.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { useProjectData } from '../hooks/useProjectData.js';
import {
  DATA_GROUPS,
  DATA_SECTIONS,
  displayTitle,
  EMPTY_MARK,
  EMPTY_SECTION,
  openTarget,
  recordFields,
} from '../model/projectData.js';

function RefreshIcon() {
  return (
    <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M13.2 8A5.2 5.2 0 1 1 11.4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M11.2 2.4v2.8H8.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function countLabel(section, counts, countErrors) {
  if (!section.hasCount) return '';
  if (countErrors[section.id]) return EMPTY_MARK;
  const value = counts[section.id];
  if (value == null) return EMPTY_MARK;
  return String(value);
}

function FieldValue({ field }) {
  if (field.kind === 'langs') {
    return (
      <div className="mt-0.5 grid gap-0.5">
        {field.langs.map((row) => (
          <p key={row.lang} className="m-0 text-ui text-ink">
            <span className="mr-1.5 text-cap font-semibold text-muted">{row.badge}</span>
            <span className={row.missing ? 'text-muted' : ''}>{row.text}</span>
          </p>
        ))}
      </div>
    );
  }

  if (field.kind === 'ref') {
    return (
      <p className="mt-0.5 mb-0 text-ui text-ink">
        {field.value || EMPTY_MARK}
        {field.id ? <span className="ml-1.5 text-cap text-muted">{field.id}</span> : null}
      </p>
    );
  }

  return <p className="mt-0.5 mb-0 text-ui text-ink">{field.value || EMPTY_MARK}</p>;
}

export function DataPanel({ projectId, onOpenTab }) {
  const data = useProjectData(projectId);
  const section = DATA_SECTIONS.find((item) => item.id === data.sectionId) || DATA_SECTIONS[0];
  const target = openTarget(section.id);
  const selected = data.selected || data.visible[0] || null;
  const fields = selected ? recordFields(section.id, selected, data.lookups) : [];
  const needsClient = section.id === 'answers' && !data.clientId;
  const turnsOnly = section.id === 'turns';

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <div className="mb-2 flex h-9 shrink-0 items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="m-0 truncate text-ui font-semibold text-ink">{section.label}</p>
          <p className="m-0 truncate text-cap text-muted">{section.hint}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {target ? (
            <Button
              kind="secondary"
              className="hub-compact-btn"
              onClick={() => onOpenTab?.(target.tab, target.section)}
            >
              Open
            </Button>
          ) : null}
          <Button
            kind="secondary"
            className="hub-compact-btn px-2"
            title="Refresh"
            aria-label="Refresh"
            onClick={() => data.refresh()}
          >
            <RefreshIcon />
          </Button>
        </div>
      </div>

      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-3 overflow-hidden min-[900px]:grid-cols-[216px_minmax(0,1fr)_264px]">
        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden border-line min-[900px]:border-r min-[900px]:pr-3">
          <div className="min-h-0 flex-1 overflow-y-auto">
            {DATA_GROUPS.map((group) => (
              <div key={group.id} className="mb-3">
                <p className="m-0 px-2 text-cap font-semibold tracking-[0.08em] text-muted uppercase">{group.label}</p>
                <p className="mt-0.5 mb-1 px-2 text-cap text-muted">{group.hint}</p>
                <ul className="m-0 flex list-none flex-col p-0">
                  {DATA_SECTIONS.filter((item) => item.group === group.id).map((item) => {
                    const selected = item.id === data.sectionId;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          title={item.hint}
                          className={`flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-ctl border-0 px-2 py-1 text-left ${selected ? 'bg-sand' : 'bg-transparent hover:bg-hover'}`}
                          onClick={() => data.selectSection(item.id)}
                        >
                          <span className="min-w-0 flex-1 truncate text-ui text-ink">{item.label}</span>
                          <span className="shrink-0 text-cap text-muted">{countLabel(item, data.counts, data.countErrors)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden border-line min-[900px]:border-r min-[900px]:pr-3">
          {turnsOnly ? (
            <p className="m-0 px-1 py-2 text-ui text-muted">Список ходов здесь не загружается. Откройте Hub.</p>
          ) : (
            <>
              <div className="shrink-0">
                <TextInput
                  aria-label="Поиск"
                  placeholder="Поиск по названию"
                  value={data.query}
                  onChange={(event) => data.setQuery(event.target.value)}
                />
              </div>
              {data.error ? (
                <p className="mt-2 mb-0 shrink-0 text-danger" role="alert">{data.error}</p>
              ) : null}
              <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
                {data.loading ? (
                  <p className="m-0 px-2 py-2 text-ui text-muted" role="status">Loading…</p>
                ) : needsClient ? (
                  <p className="m-0 px-2 py-2 text-ui text-muted">Сначала выберите клиента в разделе Clients.</p>
                ) : data.visible.length ? (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {data.visible.map((record) => {
                      const isSelected = record.id === (selected?.id || data.selectedId);
                      const title = displayTitle(section.id, record);
                      return (
                        <li key={record.id}>
                          <button
                            type="button"
                            title={title}
                            className={`flex w-full min-w-0 cursor-pointer items-center rounded-ctl border-0 px-2 py-1 text-left ${isSelected ? 'bg-sand' : 'bg-transparent hover:bg-hover'}`}
                            onClick={() => data.selectRecord(record.id)}
                          >
                            <span className="min-w-0 flex-1 truncate text-ui text-ink">{title}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : data.error ? null : (
                  <p className="m-0 px-2 py-2 text-ui text-muted">{EMPTY_SECTION}</p>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 overflow-y-auto">
            {turnsOnly ? (
              <p className="m-0 text-ui text-muted">Подробности хода смотрите во вкладке Hub.</p>
            ) : selected ? (
              <dl className="m-0 grid gap-2">
                {fields.map((field) => (
                  <div key={field.key}>
                    <dt className="text-cap font-semibold text-muted">{field.label}</dt>
                    <dd className="m-0">
                      <FieldValue field={field} />
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="m-0 text-ui text-muted">Выберите запись</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

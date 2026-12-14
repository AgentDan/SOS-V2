import {
  filterUsers,
  formatCreated,
  formatLastLogin,
  isSelf,
  isUserActive,
  typeCounts,
  typeLabel,
  userType,
} from '../model.js';

const roleTone = {
  dev: 'bg-[#d9efe4] text-ok',
  admin: 'bg-amber-soft text-amber-ink',
  client: 'bg-[#ece7dc] text-ink',
};

function projectLabel(user, projects) {
  if (userType(user) !== 'client') return '—';
  if (!user.projectId) return 'No project';
  const project = (projects || []).find((item) => item.id === user.projectId);
  return project ? project.name : 'No project';
}

export function UsersList({ users, query, filter, selectedId, actor, loading, projects, onQuery, onFilter, onClear, onOpen }) {
  if (loading) {
    return (
      <div className="rounded-[14px] border border-line bg-white p-4" aria-busy="true" aria-live="polite">
        <p className="text-muted">Loading users…</p>
        <div className="mt-3 grid gap-2" aria-hidden="true">
          <span className="h-8 rounded bg-cream" />
          <span className="h-8 rounded bg-cream" />
          <span className="h-8 rounded bg-cream" />
          <span className="h-8 rounded bg-cream" />
        </div>
      </div>
    );
  }

  const counts = typeCounts(users);
  const visible = filterUsers(users, { query, type: filter });
  const chips = [
    ['all', 'All', counts.all],
    ['dev', 'Dev', counts.dev],
    ['admin', 'Admin', counts.admin],
    ['client', 'Client', counts.client],
  ];

  return (
    <div className="rounded-[14px] border border-line bg-white">
      <div className="flex flex-col gap-3 p-4">
        <label className="flex flex-col gap-1.5 text-[13px] font-medium" htmlFor="users-search">
          <span>Search by login</span>
          <input
            id="users-search"
            type="search"
            value={query}
            autoComplete="off"
            className="h-11 rounded-[10px] border border-line-strong bg-white px-3"
            onChange={(event) => onQuery(event.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type">
          {chips.map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              className={`h-9 cursor-pointer rounded-full px-3 text-sm font-semibold ${filter === id ? 'bg-charcoal text-white' : 'border border-line-strong bg-white'}`}
              aria-pressed={filter === id}
              onClick={() => onFilter(id)}
            >
              {label} · {count}
            </button>
          ))}
        </div>
      </div>
      {visible.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  {['Login', 'Type', 'Project', 'Status', 'Last login', 'Created'].map((label) => (
                    <th key={label} scope="col" className="border-t border-line px-3 py-3 text-left text-xs font-semibold text-muted">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => {
                  const active = isUserActive(user);
                  const type = userType(user);
                  return (
                    <tr
                      key={user.id}
                      className={`cursor-pointer ${user.id === selectedId ? 'bg-[#fbe8df]' : ''}`}
                      onClick={() => onOpen(user.id)}
                    >
                      <td className="border-t border-line px-3 py-3">
                        <button
                          type="button"
                          className="cursor-pointer border-0 bg-transparent p-0 font-semibold"
                          onClick={(event) => {
                            event.stopPropagation();
                            onOpen(user.id);
                          }}
                        >
                          {user.login}
                          {isSelf(actor, user) ? <span className="font-normal text-muted"> (you)</span> : null}
                        </button>
                      </td>
                      <td className="border-t border-line px-3 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${roleTone[type] || roleTone.client}`}>{typeLabel(type)}</span>
                      </td>
                      <td className="border-t border-line px-3 py-3">{projectLabel(user, projects)}</td>
                      <td className="border-t border-line px-3 py-3">
                        <span className={`inline-flex items-center gap-1.5 ${active ? 'text-ok' : 'text-danger'}`}>
                          <span className={`size-2 rounded-full ${active ? 'bg-ok' : 'bg-danger'}`} aria-hidden="true" />
                          {active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="border-t border-line px-3 py-3">{formatLastLogin(user.lastLoginAt)}</td>
                      <td className="border-t border-line px-3 py-3">{formatCreated(user.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="m-0 px-4 py-3 text-sm text-muted">{visible.length} users</p>
        </>
      ) : (
        <div className="border-t border-line px-4 py-6">
          <p className="m-0">No users match</p>
          <button type="button" className="mt-2 cursor-pointer border-0 bg-transparent p-0 font-semibold text-ember" onClick={onClear}>
            Clear search
          </button>
        </div>
      )}
    </div>
  );
}

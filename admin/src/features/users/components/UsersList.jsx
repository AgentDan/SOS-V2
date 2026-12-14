import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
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
  dev: 'ok',
  admin: 'warn',
  client: 'neutral',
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
      <Card className="p-4" aria-busy="true" aria-live="polite">
        <p className="text-muted">Loading users…</p>
        <div className="mt-3 grid gap-2" aria-hidden="true">
          <span className="h-8 rounded bg-cream" />
          <span className="h-8 rounded bg-cream" />
          <span className="h-8 rounded bg-cream" />
          <span className="h-8 rounded bg-cream" />
        </div>
      </Card>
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
    <Card>
      <div className="flex flex-col gap-3 p-4">
        <Field id="users-search" label="Search by login">
          <TextInput
            id="users-search"
            type="search"
            value={query}
            autoComplete="off"
            onChange={(event) => onQuery(event.target.value)}
          />
        </Field>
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
            <Table wrap={false}>
              <thead>
                <tr>
                  {['Login', 'Type', 'Project', 'Status', 'Last login', 'Created'].map((label) => (
                    <Th key={label} className="border-t border-line">
                      {label}
                    </Th>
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
                      className={`cursor-pointer ${user.id === selectedId ? 'bg-orange-soft' : ''}`}
                      onClick={() => onOpen(user.id)}
                    >
                      <Td>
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
                      </Td>
                      <Td>
                        <Pill tone={roleTone[type] || 'neutral'}>{typeLabel(type)}</Pill>
                      </Td>
                      <Td>{projectLabel(user, projects)}</Td>
                      <Td>
                        <span className={`inline-flex items-center gap-1.5 ${active ? 'text-ok' : 'text-danger'}`}>
                          <span className={`size-2 rounded-full ${active ? 'bg-ok' : 'bg-danger'}`} aria-hidden="true" />
                          {active ? 'Active' : 'Disabled'}
                        </span>
                      </Td>
                      <Td>{formatLastLogin(user.lastLoginAt)}</Td>
                      <Td>{formatCreated(user.createdAt)}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
          <p className="m-0 px-4 py-3 text-sm text-muted">{visible.length} users</p>
        </>
      ) : (
        <div className="border-t border-line px-4 py-6">
          <p className="m-0">No users match</p>
          <Button kind="secondary" className="mt-2 border-0 bg-transparent p-0 text-ember" onClick={onClear}>
            Clear search
          </Button>
        </div>
      )}
    </Card>
  );
}

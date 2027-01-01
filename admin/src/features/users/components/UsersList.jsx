import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { FilterChips } from '../../../shared/ui/FilterChips.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import {
  filterUsers,
  formatCreated,
  formatLastLogin,
  isSelf,
  readUserStatus,
  statusCounts,
  statusLabel,
  typeCounts,
  typeLabel,
  userType,
  isTestClient,
} from '../model.js';

const statusTone = {
  active: { text: 'text-ok', dot: 'bg-ok' },
  disabled: { text: 'text-danger', dot: 'bg-danger' },
  archived: { text: 'text-muted', dot: 'bg-muted' },
};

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

export function UsersList({ users, query, filter, statusFilter, selectedId, actor, loading, projects, onQuery, onFilter, onStatusFilter, onClear, onOpen }) {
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
  const statuses = statusCounts(users);
  const visible = filterUsers(users, { query, type: filter, status: statusFilter });
  const chips = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'dev', label: 'Dev', count: counts.dev },
    { id: 'admin', label: 'Admin', count: counts.admin },
    { id: 'client', label: 'Client', count: counts.client },
  ];
  const statusChips = [
    { id: 'all', label: 'All statuses', count: statuses.all },
    { id: 'active', label: 'Active', count: statuses.active },
    { id: 'disabled', label: 'Disabled', count: statuses.disabled },
    { id: 'archived', label: 'Archived', count: statuses.archived },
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
        <FilterChips
          label="Filter by type"
          items={chips}
          selected={filter}
          onSelect={onFilter}
        />
        <FilterChips
          label="Filter by status"
          items={statusChips}
          selected={statusFilter}
          onSelect={onStatusFilter}
        />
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
                  const status = readUserStatus(user);
                  const tone = statusTone[status] || statusTone.disabled;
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
                          className="cursor-pointer border-0 bg-transparent p-0 font-semibold hover:text-ember focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                          onClick={(event) => {
                            event.stopPropagation();
                            onOpen(user.id);
                          }}
                        >
                          {user.login}
                          {isSelf(actor, user) ? <span className="font-normal text-muted"> (you)</span> : null}
                          {isTestClient(user) ? <span className="ml-2 font-normal text-muted">test</span> : null}
                        </button>
                      </Td>
                      <Td>
                        <Pill tone={roleTone[type] || 'neutral'}>{typeLabel(type)}</Pill>
                      </Td>
                      <Td>{projectLabel(user, projects)}</Td>
                      <Td>
                        <span className={`inline-flex items-center gap-1.5 ${tone.text}`}>
                          <span className={`size-2 rounded-full ${tone.dot}`} aria-hidden="true" />
                          {statusLabel(status)}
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

import { useCallback, useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { FrameBand } from '../../../shared/ui/FrameBand.jsx';
import { FrameBody } from '../../../shared/ui/FrameBody.jsx';
import { Sheet } from '../../../shared/ui/Sheet.jsx';
import { getUser, setUser } from '../../../shared/lib/session.js';
import { useUsers } from '../hooks.js';
import { deleteBlock, generatePassword, userType } from '../model.js';
import { UsersList } from '../components/UsersList.jsx';
import { BlockedUserDialog, DeleteUserDialog } from '../components/DeleteDialog.jsx';
import { EditUserPanel, EmptyUserPanel, NewUserPanel } from '../components/UserPanel.jsx';

const emptyDraft = { login: '', password: '', type: 'client', projectId: '', savedPassword: '', test: false };

function fieldFromError(err) {
  return err?.data?.field || '';
}

export function UsersPage() {
  const usersApi = useUsers();
  const actor = getUser() || { login: '', role: '' };
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [mode, setMode] = useState('none');
  const [errors, setErrors] = useState({});
  const [created, setCreated] = useState(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [dialog, setDialog] = useState(null);
  const [confirmText, setConfirmText] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [notice, setNotice] = useState('');

  const selectedUser = users.find((user) => user.id === selectedId) || null;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, projectData] = await Promise.all([usersApi.list(), usersApi.projects()]);
      const nextUsers = data?.users || [];
      setUsers(nextUsers);
      setProjects(projectData?.projects || []);
      setSelectedId((current) => (current && !nextUsers.some((user) => user.id === current) ? null : current));
    } catch (err) {
      setError(err.message || 'Could not load users');
    } finally {
      setLoading(false);
    }
  }, [usersApi.list, usersApi.projects]);

  useEffect(() => {
    load();
  }, [load]);

  function patchDraft(patch) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function closePanel() {
    setMode('none');
    setSelectedId(null);
    setCreated(null);
    setErrors({});
    setDraft(emptyDraft);
  }

  function openEdit(id) {
    const user = users.find((item) => item.id === id);
    if (!user) return;
    setSelectedId(id);
    setMode('edit');
    setCreated(null);
    setErrors({});
    setDraft({
      login: user.login,
      password: '',
      type: userType(user),
      projectId: user.projectId || '',
      savedPassword: '',
      test: user.test === true,
    });
    setNotice('');
  }

  function applyServerError(err) {
    const field = fieldFromError(err);
    const message = err.message || 'The request could not be completed.';
    if (field) setErrors({ [field]: message });
    else if (/login is already taken/i.test(message)) setErrors({ login: message });
    else setErrors({ form: message });
  }

  async function refreshUsers() {
    const data = await usersApi.list();
    setUsers(data?.users || []);
  }

  async function createUser(event) {
    event.preventDefault();
    setErrors({});
    try {
      await usersApi.create({
        login: draft.login,
        password: draft.password,
        type: draft.type,
        projectId: draft.type === 'client' ? draft.projectId || null : null,
        test: draft.type === 'client' ? draft.test === true : false,
      });
      setCreated({ login: draft.login.trim(), password: draft.password });
      setNotice('User created');
      await refreshUsers();
    } catch (err) {
      applyServerError(err);
    }
  }

  async function saveUser() {
    if (!selectedUser) return;
    const type = draft.type || userType(selectedUser);
    const password = draft.password || '';
    const projectId = type === 'client' ? draft.projectId || '' : '';
    setErrors({});
    try {
      const body = {};
      if (type !== userType(selectedUser)) body.type = type;
      if ((selectedUser.projectId || '') !== projectId || type !== 'client') body.projectId = projectId || null;
      if (actor.role === 'dev' && type === 'client' && (selectedUser.test === true) !== (draft.test === true)) {
        body.test = draft.test === true;
      }
      if (Object.keys(body).length) await usersApi.update(selectedUser.id, body);
      else if (!password) await usersApi.update(selectedUser.id, { type });
      if (password) {
        await usersApi.setPassword(selectedUser.id, password);
        setDraft((current) => ({ ...current, savedPassword: password, password: '' }));
      }
      setNotice('Changes saved');
      await refreshUsers();
      if (selectedUser.login === actor.login) {
        try {
          setUser(await usersApi.current());
        } catch {
          // Session may have ended after a password change.
        }
      }
    } catch (err) {
      applyServerError(err);
    }
  }

  async function changeStatus(nextStatus) {
    if (!selectedUser) return;
    try {
      await usersApi.update(selectedUser.id, { status: nextStatus });
      if (nextStatus === 'active') setNotice('User set to active');
      else if (nextStatus === 'archived') setNotice('User archived');
      else setNotice('User disabled');
      await refreshUsers();
    } catch (err) {
      applyServerError(err);
    }
  }

  const closeDialog = useCallback(() => {
    setDialog(null);
    setConfirmText('');
    setDialogError('');
  }, []);

  async function confirmDelete() {
    if (!selectedUser) return;
    try {
      await usersApi.remove(selectedUser.id);
      closeDialog();
      setNotice('User deleted');
      setMode('none');
      setSelectedId(null);
      await refreshUsers();
    } catch (err) {
      setDialogError(err.message || 'Could not delete this user');
    }
  }

  function startDelete() {
    if (!selectedUser) return;
    const block = deleteBlock(actor, selectedUser, users);
    setDialog(block.blocked ? 'blocked' : 'delete');
    setConfirmText('');
    setDialogError('');
  }

  let panel = <EmptyUserPanel />;
  if (mode === 'new') {
    panel = (
      <NewUserPanel
        actor={actor}
        draft={draft}
        errors={errors}
        created={created}
        projects={projects}
        onDraft={patchDraft}
        onGenerate={() => patchDraft({ password: generatePassword(14) })}
        onSubmit={createUser}
        onClose={closePanel}
      />
    );
  } else if (mode === 'edit' && selectedUser) {
    panel = (
      <EditUserPanel
        actor={actor}
        user={selectedUser}
        users={users}
        draft={draft}
        errors={errors}
        projects={projects}
        onDraft={patchDraft}
        onGenerate={() => patchDraft({ password: generatePassword(14) })}
        onSave={saveUser}
        onClose={closePanel}
        onStatus={changeStatus}
        onDelete={startDelete}
        onNotice={setNotice}
      />
    );
  }

  return (
    <div>
      <FrameBand>
        <div className="min-w-0">
          <p className="m-0 text-cap font-semibold tracking-[0.08em] text-rail-muted uppercase">Users</p>
          {loading ? null : (
            <p className="m-0 font-display text-xl font-semibold text-white">{users.length} users</p>
          )}
          <p className="m-0 mt-0.5 max-w-3xl text-ui text-rail-muted">
            Register people, change their type, password or status, or delete them. Three types: Dev, Admin, Client.
            Three statuses: Active, Disabled, Archived. Nobody enters without logging in.
          </p>
        </div>
        <Button
          onClick={() => {
            setMode('new');
            setSelectedId(null);
            setCreated(null);
            setErrors({});
            setDraft(emptyDraft);
            setNotice('');
          }}
        >
          + New user
        </Button>
      </FrameBand>
      <FrameBody>
        <Sheet>
          <p className="sr-only" role="status">
            {notice}
          </p>
          {notice ? (
            <p className="mb-3 text-sm text-ok" role="status">
              {notice}
            </p>
          ) : null}
          {error ? (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
              <p className="m-0">{error}</p>
              <Button kind="secondary" onClick={() => load()}>
                Try again
              </Button>
            </div>
          ) : null}
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <UsersList
              users={users}
              query={query}
              filter={filter}
              statusFilter={statusFilter}
              selectedId={selectedId}
              actor={actor}
              loading={loading}
              projects={projects}
              onQuery={setQuery}
              onFilter={setFilter}
              onStatusFilter={setStatusFilter}
              onClear={() => {
                setQuery('');
                setFilter('all');
                setStatusFilter('all');
              }}
              onOpen={openEdit}
            />
            {loading ? null : panel}
          </div>
        </Sheet>
      </FrameBody>
      {dialog === 'delete' && selectedUser ? (
        <DeleteUserDialog user={selectedUser} typed={confirmText} error={dialogError} onTyped={setConfirmText} onConfirm={confirmDelete} onClose={closeDialog} />
      ) : null}
      {dialog === 'blocked' && selectedUser ? <BlockedUserDialog user={selectedUser} onClose={closeDialog} /> : null}
    </div>
  );
}

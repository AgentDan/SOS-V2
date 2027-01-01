import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';
import { Tabs } from '../../../shared/ui/Tabs.jsx';
import { TextInput, controlClassName } from '../../../shared/ui/TextInput.jsx';
import {
  creatableTypes,
  deleteBlock,
  formatCreatedByLine,
  readUserStatus,
  statusHint,
  statusLabel,
  statusSelectBlock,
  typeChangeBlock,
  typeLabel,
  USER_STATUSES,
  userType,
  canEditTestFlag,
} from '../model.js';
import { ClientProfile } from './ClientProfile.jsx';

const roleTone = {
  dev: 'ok',
  admin: 'warn',
  client: 'neutral',
};

function ProjectField({ id, projects, value, type, disabled, onChange }) {
  if (type !== 'client') return null;
  return (
    <>
      <Field id={id} label="Client project">
        <select
          id={id}
          name="projectId"
          value={value || ''}
          disabled={disabled}
          className={controlClassName()}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">No project</option>
          {(projects || []).map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </Field>
      {(projects || []).length ? null : (
        <p className="m-0 text-ui text-muted">No projects yet. Create one in Projects, or leave this client without a project.</p>
      )}
    </>
  );
}

export function NewUserPanel({ actor, draft, errors, created, projects, onDraft, onGenerate, onSubmit, onClose }) {
  if (created) {
    return (
      <Card as="aside" className="p-4" aria-labelledby="users-panel-title">
        <h2 id="users-panel-title" className="m-0 font-display text-xl font-semibold">
          {created.login}
        </h2>
        <p className="mt-3 text-ui text-muted">Shown once: pass it to the person</p>
        <Field id="created-password" label="Password" className="mt-3">
          <TextInput id="created-password" type="text" readOnly value={created.password} />
        </Field>
        <Button className="mt-4" onClick={onClose}>
          Done
        </Button>
      </Card>
    );
  }

  const allowed = new Set(creatableTypes(actor));
  const type = draft.type || 'client';

  return (
    <Card as="aside" className="p-4" aria-labelledby="users-panel-title">
      <h2 id="users-panel-title" className="m-0 font-display text-xl font-semibold">
        New user
      </h2>
      <form className="mt-4 flex flex-col gap-3" noValidate onSubmit={onSubmit}>
        <Field id="new-login" label="Login" error={errors?.login}>
          <TextInput
            id="new-login"
            name="login"
            type="text"
            autoComplete="off"
            value={draft.login}
            invalid={Boolean(errors?.login)}
            onChange={(event) => onDraft({ login: event.target.value })}
          />
        </Field>
        <Field id="new-password" label="Password" error={errors?.password}>
          <div className="flex gap-2">
            <TextInput
              id="new-password"
              name="password"
              type="text"
              autoComplete="new-password"
              value={draft.password}
              invalid={Boolean(errors?.password)}
              className="min-w-0 flex-1"
              onChange={(event) => onDraft({ password: event.target.value })}
            />
            <Button kind="secondary" onClick={() => onGenerate('new')}>
              Generate
            </Button>
          </div>
        </Field>
        <fieldset className="border-0 p-0">
          <legend className="text-ui font-medium">Type</legend>
          <div className="mt-1.5 flex overflow-hidden rounded-ctl border border-line-strong" role="radiogroup" aria-label="Type">
            {['dev', 'admin', 'client'].map((item) => (
              <label key={item} className={`flex-1 text-center text-sm font-semibold ${item === type ? 'bg-charcoal text-white' : 'bg-white'}`}>
                <input
                  className="sr-only"
                  type="radio"
                  name="new-type"
                  value={item}
                  checked={item === type}
                  disabled={!allowed.has(item)}
                  onChange={() => onDraft({ type: item })}
                />
                <span className="block px-2 py-2.5">{typeLabel(item)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {errors?.type ? (
          <p className="m-0 text-ui text-danger" id="type-error">
            {errors.type}
          </p>
        ) : null}
        <ProjectField id="new-project" projects={projects} value={draft.projectId} type={type} disabled={false} onChange={(projectId) => onDraft({ projectId })} />
        {type === 'client' ? (
          <label className="flex items-center gap-2 text-ui text-ink">
            <input
              type="checkbox"
              checked={draft.test === true}
              disabled={!canEditTestFlag(actor)}
              onChange={(event) => onDraft({ test: event.target.checked })}
            />
            Test client
          </label>
        ) : null}
        {errors?.projectId ? (
          <p className="m-0 text-ui text-danger" id="projectId-error">
            {errors.projectId}
          </p>
        ) : null}
        {errors?.form ? <p className="m-0 text-ui text-danger">{errors.form}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Create user</Button>
          <Button kind="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

const CLIENT_PANEL_TABS = [
  { id: 'account', label: 'Account' },
  { id: 'profile', label: 'Client profile' },
];

export function EditUserPanel({ actor, user, users, draft, errors, projects, onDraft, onGenerate, onSave, onClose, onStatus, onDelete, onNotice }) {
  const type = draft.type || userType(user);
  const status = readUserStatus(user);
  const statusLock = statusSelectBlock(actor, user, users);
  const remove = deleteBlock(actor, user, users);
  const typeLock = typeChangeBlock(actor, user);
  const passwordLock = typeLock.blocked;
  const allowed = creatableTypes(actor);
  const current = userType(user);
  const options = new Set(allowed);
  options.add(current);
  const isClient = userType(user) === 'client';
  const [panelTab, setPanelTab] = useState('account');
  const showProfile = isClient && panelTab === 'profile';

  useEffect(() => {
    setPanelTab('account');
  }, [user.id]);

  function selectTab(next) {
    setPanelTab(next);
  }

  return (
    <Card as="aside" className="p-4" aria-labelledby="users-panel-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="users-panel-title" className="m-0 font-display text-xl font-semibold">
            {user.login}
          </h2>
          <p className="mt-1 text-ui text-muted">{formatCreatedByLine(user)}</p>
        </div>
        <Pill tone={roleTone[userType(user)] || 'neutral'}>{typeLabel(userType(user))}</Pill>
      </div>
      {isClient ? (
        <div className="mt-3">
          <Tabs label="Client" tabs={CLIENT_PANEL_TABS} selected={panelTab} onSelect={selectTab} />
        </div>
      ) : null}
      {showProfile ? (
        <>
          <ClientProfile user={user} onNotice={onNotice} />
          <div className="mt-4">
            <Button kind="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </>
      ) : (
        <>
          <section className="mt-4 flex flex-col gap-3">
            <h3 className="m-0 text-sm font-semibold">Account</h3>
            <Field id="edit-type" label="Type" error={errors?.type} hint={typeLock.blocked ? typeLock.reason : undefined}>
              <select
                id="edit-type"
                name="type"
                value={type}
                disabled={typeLock.blocked}
                className={controlClassName()}
                onChange={(event) => onDraft({ type: event.target.value })}
              >
                {[...options].map((item) => (
                  <option key={item} value={item} disabled={!allowed.includes(item) && item !== current}>
                    {typeLabel(item)}
                  </option>
                ))}
              </select>
            </Field>
            <ProjectField
              id="edit-project"
              projects={projects}
              value={draft.projectId ?? user.projectId ?? ''}
              type={type}
              disabled={typeLock.blocked}
              onChange={(projectId) => onDraft({ projectId })}
            />
            {type === 'client' ? (
              <label className="flex items-center gap-2 text-ui text-ink">
                <input
                  type="checkbox"
                  checked={draft.test === true}
                  disabled={!canEditTestFlag(actor) || typeLock.blocked}
                  onChange={(event) => onDraft({ test: event.target.checked })}
                />
                Test client
              </label>
            ) : null}
            {errors?.projectId ? (
              <p className="m-0 text-ui text-danger" id="projectId-error">
                {errors.projectId}
              </p>
            ) : null}
            <Field
              id="edit-status"
              label="Status"
              error={errors?.status}
              hint={statusLock.blocked ? statusLock.reason : statusHint(user)}
            >
              <select
                id="edit-status"
                name="status"
                value={status}
                disabled={statusLock.blocked}
                className={controlClassName()}
                onChange={(event) => onStatus(event.target.value)}
              >
                {USER_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {statusLabel(item)}
                  </option>
                ))}
              </select>
            </Field>
          </section>
          <section className="mt-4 flex flex-col gap-3">
            <h3 className="m-0 text-sm font-semibold">Password</h3>
            <Field id="edit-password" label="New password" error={errors?.password} hint="Setting a new password ends all sessions of this user">
              <div className="flex gap-2">
                <TextInput
                  id="edit-password"
                  name="password"
                  type="text"
                  autoComplete="new-password"
                  value={draft.password}
                  disabled={passwordLock}
                  invalid={Boolean(errors?.password)}
                  className="min-w-0 flex-1"
                  onChange={(event) => onDraft({ password: event.target.value })}
                />
                <Button kind="secondary" disabled={passwordLock} onClick={() => onGenerate('edit')}>
                  Generate
                </Button>
              </div>
            </Field>
          </section>
          {errors?.form ? <p className="mt-3 text-ui text-danger">{errors.form}</p> : null}
          {draft.savedPassword ? (
            <>
              <p className="mt-3 text-ui text-muted">Shown once: pass it to the person</p>
              <p className="font-semibold">{draft.savedPassword}</p>
            </>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button disabled={typeLock.blocked && passwordLock} onClick={onSave}>
              Save changes
            </Button>
            <Button kind="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
          <section className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
            <div>
              <p className="m-0 font-semibold">Delete user</p>
              <p className="m-0 text-ui text-muted">Cannot be undone</p>
              {remove.blocked ? <p className="m-0 text-ui text-muted">{remove.reason}</p> : null}
            </div>
            <Button kind="danger" aria-disabled={remove.blocked ? 'true' : undefined} title={remove.blocked ? remove.reason : undefined} onClick={onDelete}>
              Delete…
            </Button>
          </section>
        </>
      )}
    </Card>
  );
}

export function EmptyUserPanel() {
  return (
    <Card as="aside" className="p-6 text-muted">
      <p className="m-0">Select a user to edit, or create a new one.</p>
    </Card>
  );
}

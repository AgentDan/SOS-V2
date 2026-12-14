import {
  creatableTypes,
  deleteBlock,
  disableBlock,
  formatCreatedByLine,
  isUserActive,
  typeChangeBlock,
  typeLabel,
  userType,
} from '../model.js';

const roleTone = {
  dev: 'bg-[#d9efe4] text-ok',
  admin: 'bg-amber-soft text-amber-ink',
  client: 'bg-[#ece7dc] text-ink',
};

function FieldError({ errors, name }) {
  if (!errors?.[name]) return null;
  return (
    <p className="m-0 text-[13px] text-danger" id={`${name}-error`}>
      {errors[name]}
    </p>
  );
}

function ProjectField({ id, projects, value, type, disabled, onChange }) {
  if (type !== 'client') return null;
  return (
    <>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium" htmlFor={id}>
        <span>Client project</span>
        <select id={id} name="projectId" value={value || ''} disabled={disabled} className="h-11 rounded-[10px] border border-line-strong bg-white px-3" onChange={(event) => onChange(event.target.value)}>
          <option value="">No project</option>
          {(projects || []).map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </label>
      {(projects || []).length ? null : (
        <p className="m-0 text-[13px] text-muted">No projects yet. Create one in Projects, or leave this client without a project.</p>
      )}
    </>
  );
}

const fieldClass = (invalid) => `h-11 rounded-[10px] bg-white px-3 ${invalid ? 'border-2 border-danger' : 'border border-line-strong'}`;

export function NewUserPanel({ actor, draft, errors, created, projects, onDraft, onGenerate, onSubmit, onClose }) {
  if (created) {
    return (
      <aside className="rounded-[14px] border border-line bg-white p-4" aria-labelledby="users-panel-title">
        <h2 id="users-panel-title" className="m-0 font-display text-xl font-bold">{created.login}</h2>
        <p className="mt-3 text-[13px] text-muted">Shown once: pass it to the person</p>
        <label className="mt-3 flex flex-col gap-1.5 text-[13px] font-medium" htmlFor="created-password">
          <span>Password</span>
          <input id="created-password" type="text" readOnly value={created.password} className={fieldClass(false)} />
        </label>
        <button type="button" className="mt-4 h-10 cursor-pointer rounded-[10px] bg-ember px-3.5 font-semibold text-white" onClick={onClose}>
          Done
        </button>
      </aside>
    );
  }

  const allowed = new Set(creatableTypes(actor));
  const type = draft.type || 'client';

  return (
    <aside className="rounded-[14px] border border-line bg-white p-4" aria-labelledby="users-panel-title">
      <h2 id="users-panel-title" className="m-0 font-display text-xl font-bold">New user</h2>
      <form className="mt-4 flex flex-col gap-3" noValidate onSubmit={onSubmit}>
        <label className="flex flex-col gap-1.5 text-[13px] font-medium" htmlFor="new-login">
          <span>Login</span>
          <input id="new-login" name="login" type="text" autoComplete="off" value={draft.login} className={fieldClass(errors?.login)} aria-invalid={errors?.login ? 'true' : 'false'} onChange={(event) => onDraft({ login: event.target.value })} />
        </label>
        <FieldError errors={errors} name="login" />
        <div className="flex flex-col gap-1.5 text-[13px] font-medium">
          <label htmlFor="new-password">Password</label>
          <div className="flex gap-2">
            <input id="new-password" name="password" type="text" autoComplete="new-password" value={draft.password} className={`${fieldClass(errors?.password)} min-w-0 flex-1`} aria-invalid={errors?.password ? 'true' : 'false'} onChange={(event) => onDraft({ password: event.target.value })} />
            <button type="button" className="h-11 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3 font-semibold" onClick={() => onGenerate('new')}>Generate</button>
          </div>
        </div>
        <FieldError errors={errors} name="password" />
        <fieldset className="border-0 p-0">
          <legend className="text-[13px] font-medium">Type</legend>
          <div className="mt-1.5 flex overflow-hidden rounded-[10px] border border-line-strong" role="radiogroup" aria-label="Type">
            {['dev', 'admin', 'client'].map((item) => (
              <label key={item} className={`flex-1 text-center text-sm font-semibold ${item === type ? 'bg-charcoal text-white' : 'bg-white'}`}>
                <input className="sr-only" type="radio" name="new-type" value={item} checked={item === type} disabled={!allowed.has(item)} onChange={() => onDraft({ type: item })} />
                <span className="block px-2 py-2.5">{typeLabel(item)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <FieldError errors={errors} name="type" />
        <ProjectField id="new-project" projects={projects} value={draft.projectId} type={type} disabled={false} onChange={(projectId) => onDraft({ projectId })} />
        <FieldError errors={errors} name="projectId" />
        {errors?.form ? <p className="m-0 text-[13px] text-danger">{errors.form}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="h-10 cursor-pointer rounded-[10px] bg-ember px-3.5 font-semibold text-white">Create user</button>
          <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </aside>
  );
}

export function EditUserPanel({ actor, user, users, draft, errors, projects, onDraft, onGenerate, onSave, onClose, onToggle, onDelete }) {
  const type = draft.type || userType(user);
  const active = isUserActive(user);
  const disable = disableBlock(actor, user, users);
  const remove = deleteBlock(actor, user, users);
  const typeLock = typeChangeBlock(actor, user);
  const passwordLock = typeLock.blocked;
  const disableBlocked = active && disable.blocked;
  const enableBlocked = !active && typeLock.blocked;
  const statusBlocked = disableBlocked || enableBlocked;
  const statusReason = disableBlocked ? disable.reason : enableBlocked ? typeLock.reason : '';
  const allowed = creatableTypes(actor);
  const current = userType(user);
  const options = new Set(allowed);
  options.add(current);

  return (
    <aside className="rounded-[14px] border border-line bg-white p-4" aria-labelledby="users-panel-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="users-panel-title" className="m-0 font-display text-xl font-bold">{user.login}</h2>
          <p className="mt-1 text-[13px] text-muted">{formatCreatedByLine(user)}</p>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${roleTone[userType(user)] || roleTone.client}`}>{typeLabel(userType(user))}</span>
      </div>
      <section className="mt-4 flex flex-col gap-3">
        <h3 className="m-0 text-sm font-semibold">Account</h3>
        <label className="flex flex-col gap-1.5 text-[13px] font-medium" htmlFor="edit-type">
          <span>Type</span>
          <select id="edit-type" name="type" value={type} disabled={typeLock.blocked} className={fieldClass(false)} onChange={(event) => onDraft({ type: event.target.value })}>
            {[...options].map((item) => (
              <option key={item} value={item} disabled={!allowed.includes(item) && item !== current}>{typeLabel(item)}</option>
            ))}
          </select>
        </label>
        {typeLock.blocked ? <p className="m-0 text-[13px] text-muted">{typeLock.reason}</p> : null}
        <FieldError errors={errors} name="type" />
        <ProjectField id="edit-project" projects={projects} value={draft.projectId ?? user.projectId ?? ''} type={type} disabled={typeLock.blocked} onChange={(projectId) => onDraft({ projectId })} />
        <FieldError errors={errors} name="projectId" />
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="m-0 font-semibold">{active ? 'Active' : 'Disabled'}</p>
            <p className="m-0 text-[13px] text-muted">{active ? 'Disable to block login and keep the record' : 'Enable to allow this person to log in again'}</p>
            {statusBlocked ? <p className="m-0 text-[13px] text-muted" id="disable-reason">{statusReason}</p> : null}
          </div>
          <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold disabled:cursor-not-allowed disabled:opacity-50" disabled={statusBlocked} title={statusBlocked ? statusReason : undefined} onClick={onToggle}>
            {active ? 'Disable' : 'Enable'}
          </button>
        </div>
      </section>
      <section className="mt-4 flex flex-col gap-3">
        <h3 className="m-0 text-sm font-semibold">Password</h3>
        <div className="flex flex-col gap-1.5 text-[13px] font-medium">
          <label htmlFor="edit-password">New password</label>
          <div className="flex gap-2">
            <input id="edit-password" name="password" type="text" autoComplete="new-password" value={draft.password} disabled={passwordLock} className={`${fieldClass(errors?.password)} min-w-0 flex-1`} onChange={(event) => onDraft({ password: event.target.value })} />
            <button type="button" className="h-11 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3 font-semibold disabled:opacity-50" disabled={passwordLock} onClick={() => onGenerate('edit')}>Generate</button>
          </div>
        </div>
        <FieldError errors={errors} name="password" />
        <p className="m-0 text-[13px] text-muted">Setting a new password ends all sessions of this user</p>
      </section>
      {errors?.form ? <p className="mt-3 text-[13px] text-danger">{errors.form}</p> : null}
      {draft.savedPassword ? (
        <>
          <p className="mt-3 text-[13px] text-muted">Shown once: pass it to the person</p>
          <p className="font-semibold">{draft.savedPassword}</p>
        </>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="h-10 cursor-pointer rounded-[10px] bg-ember px-3.5 font-semibold text-white disabled:opacity-50" disabled={typeLock.blocked && passwordLock} onClick={onSave}>Save changes</button>
        <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onClose}>Close</button>
      </div>
      <section className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
        <div>
          <p className="m-0 font-semibold">Delete user</p>
          <p className="m-0 text-[13px] text-muted">Cannot be undone</p>
          {remove.blocked ? <p className="m-0 text-[13px] text-muted">{remove.reason}</p> : null}
        </div>
        <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-danger bg-white px-3.5 font-semibold text-danger" aria-disabled={remove.blocked ? 'true' : undefined} title={remove.blocked ? remove.reason : undefined} onClick={onDelete}>
          Delete…
        </button>
      </section>
    </aside>
  );
}

export function EmptyUserPanel() {
  return (
    <aside className="rounded-[14px] border border-line bg-white p-6 text-muted">
      <p className="m-0">Select a user to edit, or create a new one.</p>
    </aside>
  );
}

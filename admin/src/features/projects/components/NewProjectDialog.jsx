export function NewProjectDialog({
  projects,
  name,
  mode,
  copyFromId,
  error,
  onName,
  onMode,
  onCopyFrom,
  onCreate,
  onClose,
}) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-charcoal/45 p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[440px] rounded-[14px] border border-line bg-white p-5" role="dialog" aria-modal="true" aria-labelledby="new-project-title">
        <h2 id="new-project-title" className="mb-2 font-display text-xl font-bold">New project</h2>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold" htmlFor="new-project-name">
          Project name
          <input
            id="new-project-name"
            value={name}
            maxLength={60}
            className="h-11 rounded-[10px] border border-line-strong px-3 font-normal"
            placeholder="For example: Studio Pro"
            autoFocus
            onChange={(event) => onName(event.target.value)}
          />
        </label>
        {error ? (
          <p className="mt-1.5 text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <p className="mt-2 text-[13px] text-muted">You can rename it any time.</p>
        <fieldset className="mt-3 border-0 p-0">
          <legend>Start from</legend>
          <label className={`mt-2 flex gap-2.5 rounded-[10px] border p-2.5 ${mode === 'empty' ? 'border-ember bg-[#fbe8df]' : 'border-line-strong'}`}>
            <input type="radio" name="start-from" value="empty" checked={mode === 'empty'} onChange={() => onMode('empty')} />
            <span className="flex flex-col gap-0.5">
              <strong>Empty project</strong>
              <small className="text-muted">A clean catalog: add types, models and kits yourself</small>
            </span>
          </label>
          <label className={`mt-2 flex gap-2.5 rounded-[10px] border p-2.5 ${mode === 'copy' ? 'border-ember bg-[#fbe8df]' : 'border-line-strong'}`}>
            <input type="radio" name="start-from" value="copy" checked={mode === 'copy'} onChange={() => onMode('copy')} />
            <span className="flex flex-col gap-0.5">
              <strong>Copy of another project</strong>
              <small className="text-muted">Takes its whole catalog as a starting point</small>
            </span>
          </label>
          {mode === 'copy' ? (
            <label className="mt-2 block">
              <span className="sr-only">Project to copy</span>
              <select id="copy-from" className="h-11 w-full rounded-[10px] border border-line-strong px-3" value={copyFromId} onChange={(event) => onCopyFrom(event.target.value)}>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </fieldset>
        <div className="mt-4 flex gap-2">
          <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="h-10 cursor-pointer rounded-[10px] bg-ember px-3.5 font-semibold text-white" onClick={onCreate}>
            Create project
          </button>
        </div>
      </div>
    </div>
  );
}

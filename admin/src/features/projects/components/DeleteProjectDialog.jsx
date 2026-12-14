export function DeleteProjectDialog({ project, typed, onTyped, onConfirm, onClose }) {
  const enabled = typed === project.name;
  const counts = project.counts || {};
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-charcoal/45 p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[440px] rounded-[14px] border border-line bg-white p-5" role="dialog" aria-modal="true" aria-labelledby="delete-project-title">
        <h2 id="delete-project-title" className="mb-2 font-display text-xl font-bold">Delete project {project.name}?</h2>
        <p>The whole catalog of this project is deleted with it. This cannot be undone.</p>
        <ul className="my-3 grid list-none grid-cols-3 gap-1.5 rounded-[10px] bg-danger-soft p-2.5 sm:grid-cols-5">
          <li>
            <strong>{counts.products || 0}</strong>
            <span>products</span>
          </li>
          <li>
            <strong>{counts.types || 0}</strong>
            <span>types</span>
          </li>
          <li>
            <strong>{counts.kits || 0}</strong>
            <span>kits</span>
          </li>
          <li>
            <strong>{counts.models || 0}</strong>
            <span>3D models</span>
          </li>
          <li>
            <strong>{counts.rooms || 0}</strong>
            <span>rooms</span>
          </li>
        </ul>
        <p className="mb-3 rounded-lg bg-amber-soft px-2.5 py-2 text-amber-ink">Clients assigned to this project lose access to it.</p>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold" htmlFor="delete-confirm">
          Type &quot;{project.name}&quot; to confirm
          <input
            id="delete-confirm"
            value={typed}
            autoComplete="off"
            className="h-11 rounded-[10px] border border-line-strong px-3 font-normal"
            autoFocus
            onChange={(event) => onTyped(event.target.value)}
          />
        </label>
        <div className="mt-4 flex gap-2">
          <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="h-10 cursor-pointer rounded-[10px] bg-danger px-3.5 font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#f3c7c4]" disabled={!enabled} onClick={onConfirm}>
            Delete project
          </button>
        </div>
      </div>
    </div>
  );
}

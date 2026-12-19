import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Menu, MenuItem } from '../../../shared/ui/Menu.jsx';

export function ProjectActionsMenu({
  onNew,
  onLoad,
  onExport,
  onRename,
  onDelete,
  renaming = false,
  loadingProject = false,
  exporting = false,
}) {
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKey(event) {
      if (event.key !== 'Escape') return;
      setOpen((value) => {
        if (value) {
          rootRef.current?.querySelector('button[aria-label="Project actions"]')?.focus();
        }
        return false;
      });
    }
    function onDocClick(event) {
      if (rootRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onDocClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onDocClick);
    };
  }, []);

  function choose(handler) {
    setOpen(false);
    handler?.();
  }

  return (
    <div className="relative" ref={rootRef}>
      <Button
        kind="secondary"
        onDark
        className="w-10 px-0"
        aria-label="Project actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg className="size-4" viewBox="0 0 16 16" aria-hidden="true">
          <line x1="2" y1="4" x2="14" y2="4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="2" y1="8" x2="14" y2="8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="2" y1="12" x2="14" y2="12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </Button>
      {open ? (
        <Menu className="top-[calc(100%+8px)] right-0 text-ink">
          <MenuItem onClick={() => choose(onNew)}>+ New project</MenuItem>
          <MenuItem disabled={loadingProject} onClick={() => choose(onLoad)}>
            {loadingProject ? 'Loading…' : 'Load project'}
          </MenuItem>
          <MenuItem disabled={exporting} onClick={() => choose(onExport)}>
            {exporting ? 'Exporting…' : 'Export project'}
          </MenuItem>
          {renaming ? null : (
            <MenuItem onClick={() => choose(onRename)}>Rename</MenuItem>
          )}
          <div role="separator" className="my-1 border-t border-line" />
          <MenuItem className="text-danger hover:bg-danger-soft" onClick={() => choose(onDelete)}>
            Delete
          </MenuItem>
        </Menu>
      ) : null}
    </div>
  );
}

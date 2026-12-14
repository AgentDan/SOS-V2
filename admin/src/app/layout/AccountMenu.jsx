import { useEffect, useRef, useState } from 'react';
import { Menu, MenuItem } from '../../shared/ui/Menu.jsx';
import { Pill } from '../../shared/ui/Pill.jsx';
import { sectionById } from '../sections.js';

function roleLabel(role) {
  if (role === 'dev') return 'Dev';
  if (role === 'admin') return 'Admin';
  if (role === 'client') return 'Client';
  return role || '';
}

function accountLetter(login) {
  return String(login || '?').trim().slice(0, 1).toUpperCase() || '?';
}

function roleTone(role) {
  if (role === 'dev') return 'ok';
  if (role === 'admin') return 'warn';
  return 'neutral';
}

export function AccountMenu({ user, onLogout, onNotice }) {
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const usersPath = sectionById('users')?.path || '#/users';

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    function onDocClick(event) {
      if (rootRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    document.addEventListener('click', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onDocClick);
    };
  }, []);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-white py-0 pr-2.5 pl-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="inline-flex size-7 items-center justify-center rounded-full bg-orange text-sm font-semibold text-white" aria-hidden="true">
          {accountLetter(user?.login)}
        </span>
        <span>{user?.login || ''}</span>
        <Pill tone={roleTone(user?.role)}>{roleLabel(user?.role)}</Pill>
        <svg className="size-3.5" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      {open ? (
        <Menu className="top-[calc(100%+8px)] right-0">
          <MenuItem
            onClick={() => {
              setOpen(false);
              if (usersPath) location.hash = usersPath;
            }}
          >
            Users and rights
          </MenuItem>
          {['Settings', 'Versions and log', 'Link map'].map((label) => (
            <MenuItem
              key={label}
              onClick={() => {
                setOpen(false);
                onNotice?.('Not built yet');
              }}
            >
              {label}
            </MenuItem>
          ))}
          <MenuItem
            onClick={() => {
              setOpen(false);
              onLogout?.();
            }}
          >
            Log out
          </MenuItem>
        </Menu>
      ) : null}
    </div>
  );
}

export const SIDEBAR_PREF_KEY = 'sos.admin.sidebarCollapsed';

export function readSidebarCollapsed() {
  try {
    const raw = localStorage.getItem(SIDEBAR_PREF_KEY);
    if (raw === '0') return false;
    if (raw === '1') return true;
  } catch {
    // Ignore storage errors and keep the default.
  }
  return true;
}

export function writeSidebarCollapsed(collapsed) {
  try {
    localStorage.setItem(SIDEBAR_PREF_KEY, collapsed ? '1' : '0');
  } catch {
    // Ignore storage errors; the current choice still applies on this page.
  }
}

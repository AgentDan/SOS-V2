import { fetchPublishStatus } from './api.js';

export async function usePendingChanges() {
  try {
    const data = await fetchPublishStatus();
    const pending = Array.isArray(data?.pending) ? data.pending : [];
    return { pending, count: pending.length };
  } catch {
    return { pending: [], count: 0 };
  }
}

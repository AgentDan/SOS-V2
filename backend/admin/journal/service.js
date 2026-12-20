import { randomUUID } from 'node:crypto';
import { publicEntry } from './store.js';

function fail(message, code, field) {
  const error = new Error(message);
  error.code = code;
  error.field = field;
  throw error;
}

export function readKind(value) {
  if (typeof value !== 'string') fail('Kind must be a string', 'FIELD', 'kind');
  const kind = value.trim();
  if (!kind) fail('Kind is required', 'FIELD', 'kind');
  if (kind.length > 40) fail('Kind must be 40 characters or fewer', 'FIELD', 'kind');
  return kind;
}

export function readSummary(value) {
  if (typeof value !== 'string') fail('Summary must be a string', 'FIELD', 'summary');
  const summary = value.trim();
  if (!summary) fail('Summary is required', 'FIELD', 'summary');
  if (summary.length > 500) fail('Summary must be 500 characters or fewer', 'FIELD', 'summary');
  return summary;
}

export function createJournalService({ journal }) {
  return {
    async record({ projectId, kind, summary }) {
      const saved = await journal.add({
        id: randomUUID(),
        projectId,
        at: new Date().toISOString(),
        kind: readKind(kind),
        summary: readSummary(summary),
      });
      return publicEntry(saved);
    },

    async list(projectId, { limit = 50, before } = {}) {
      const page = await journal.list(projectId, { limit, before });
      return {
        entries: page.entries.map(publicEntry),
        hasMore: page.hasMore === true,
      };
    },

    removeProject(projectId) {
      return journal.removeProject(projectId);
    },
  };
}

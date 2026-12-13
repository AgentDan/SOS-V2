import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const config = {
  auth: {
    sessionTtlHours: 12,
    minPasswordLength: 8,
    maxFailures: 5,
    lockMinutes: 10,
    sessionDir: path.join(projectRoot, 'runtime', 'sessions'),
    cookieName: 'sos_session',
    jsonLimit: '10kb',
    maxLoginLength: 64,
    maxPasswordLength: 256,
  },
};

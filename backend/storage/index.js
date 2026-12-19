import { createS3Storage } from './s3.js';

function configured(env) {
  return ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'].every((key) => {
    const value = env?.[key];
    return typeof value === 'string' && value.trim() !== '';
  });
}

function unavailable() {
  const error = new Error('Storage is not configured');
  error.code = 'STORAGE_OFF';
  throw error;
}

function unconfigured() {
  return {
    async put() {
      unavailable();
    },
    async remove() {
      unavailable();
    },
    async get() {
      unavailable();
    },
    async signedGetUrl() {
      unavailable();
    },
    isConfigured() {
      return false;
    },
  };
}

export function createStorage(env = {}) {
  if (!configured(env)) return unconfigured();
  return createS3Storage(env);
}

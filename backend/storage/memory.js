export function createMemoryStorage() {
  const files = new Map();

  return {
    async put(key, buffer, contentType) {
      files.set(key, {
        buffer: Buffer.from(buffer),
        contentType: contentType || '',
      });
    },

    async remove(key) {
      files.delete(key);
    },

    async signedGetUrl(key, seconds) {
      const ttl = Number(seconds) || 0;
      return `memory://${encodeURIComponent(key)}?ttl=${ttl}`;
    },

    isConfigured() {
      return true;
    },
  };
}

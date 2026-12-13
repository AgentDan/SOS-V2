import { defineConfig, loadEnv } from 'vite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const envDir = resolve(root, '..');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  const apiPort = Number(env.PORT) || 3000;

  return {
    root,
    envDir,
    base: '/admin/',
    cacheDir: resolve(root, '../node_modules/.vite-admin'),
    server: {
      host: env.VITE_DEV_HOST || 'localhost',
      port: Number(env.VITE_ADMIN_PORT) || 5174,
      strictPort: true,
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY_TARGET || `http://localhost:${apiPort}`,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: resolve(root, 'dist'),
      emptyOutDir: true,
    },
  };
});

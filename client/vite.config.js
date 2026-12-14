import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const envDir = resolve(root, '..');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '');
  const apiPort = Number(env.PORT) || 3000;

  return {
    plugins: [tailwindcss()],
    esbuild: {
      jsx: 'automatic',
      jsxImportSource: 'react',
    },
    root,
    envDir,
    cacheDir: resolve(root, '../node_modules/.vite'),
    server: {
      host: env.VITE_DEV_HOST || 'localhost',
      port: Number(env.VITE_DEV_PORT) || 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY_TARGET || `http://localhost:${apiPort}`,
          changeOrigin: true,
        },
        '/admin': {
          target: env.VITE_ADMIN_PROXY_TARGET || `http://localhost:${Number(env.VITE_ADMIN_PORT) || 5174}`,
          changeOrigin: true,
          ws: true,
        },
      },
    },
    build: {
      outDir: resolve(root, 'dist'),
      emptyOutDir: true,
    },
  };
});

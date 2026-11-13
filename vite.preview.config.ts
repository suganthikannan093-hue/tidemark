import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

/** Local-only preview that does not require a Devvit login. */
export default defineConfig({
  plugins: [react(), tailwind()],
  root: resolve(here, 'preview'),
  publicDir: resolve(here, 'public'),
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: { allow: [here] },
  },
  preview: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: resolve(here, 'dist/preview'),
    emptyOutDir: true,
  },
});

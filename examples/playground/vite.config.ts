import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const src = (p: string) => fileURLToPath(new URL(`../../src/${p}`, import.meta.url));

// Paket build edilmədən birbaşa mənbədən götürülür: src/-dakı dəyişiklik dərhal görünür.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^tourgen\/schema$/, replacement: src('schema.ts') },
      { find: /^tourgen$/, replacement: src('index.ts') },
    ],
    dedupe: ['react', 'react-dom'],
  },
  oxc: { jsx: { runtime: 'automatic' } },
  server: { port: 5180, open: true },
});

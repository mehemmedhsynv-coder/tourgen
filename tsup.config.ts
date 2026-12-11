import { defineConfig, type Options } from 'tsup';

const shared: Options = {
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  target: 'es2020',
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  outDir: 'dist',
};

export default defineConfig([
  // Server-safe giriş: schema, tiplər, parseFlows. 'use client' YOXDUR,
  // ona görə Server Component-lərdə də flow-ları validasiya etmək olar.
  {
    ...shared,
    entry: { schema: 'src/schema.ts' },
    clean: false,
  },
  // Əsas giriş: React komponenti. Next.js App Router üçün 'use client'.
  // splitting: runtime ayrıca chunk-a düşür (React.lazy ilə yüklənir).
  {
    ...shared,
    entry: { index: 'src/index.ts' },
    splitting: true,
    clean: false,
    banner: { js: "'use client';" },
  },
]);

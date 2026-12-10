import { defineConfig } from 'vite';

export default defineConfig({
  // The site build injects BASE_PATH=/demos/world-statistics/; the fallback keeps a
  // standalone `vite preview` working.
  base: process.env.BASE_PATH ?? '/demos/world-statistics/',
  build: {
    target: 'es2022',
    // The romaniser's lookup table (any-ascii, 550 kB) is one lazy chunk that only the
    // word examples load; it cannot be split further.
    chunkSizeWarningLimit: 700,
  },
});

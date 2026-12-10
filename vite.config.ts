import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { blogIndex } from './scripts/vite-blog-index'

export default defineConfig(({ isSsrBuild }) => ({
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
    blogIndex(new URL('./src/content/blog/', import.meta.url).pathname),
  ],
  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },
  // The server bundle (src/entry-server.tsx) only renders HTML; public/ is for the site.
  build: { copyPublicDir: !isSsrBuild },
  optimizeDeps: {
    entries: ['src/**/*.{ts,tsx}'],
  },
  server: {
    watch: {
      // Only the top-level projects/ checkouts — a bare '**/projects/**'
      // would also ignore src/content/projects and src/components/projects,
      // making the dev server serve stale modules for those files.
      ignored: [new URL('./projects/**', import.meta.url).pathname],
    },
  },
}))

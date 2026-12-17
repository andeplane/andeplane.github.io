import { defineConfig } from 'vite'
export default defineConfig({
  base: process.env.BASE_PATH ?? '/demos/my-house/',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
})

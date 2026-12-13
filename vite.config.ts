import { defineConfig } from 'vite'

export default defineConfig({
  base: '/alpine-duck/',
  build: { target: 'es2022', chunkSizeWarningLimit: 850 },
})

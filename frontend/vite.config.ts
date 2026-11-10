/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

// The API is always reached same-origin under /api. In development Vite
// proxies it; in containers nginx does (see nginx/default.conf.template).
const apiTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:8280'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 3200,
    strictPort: true,
    proxy: { '/api': { target: apiTarget, changeOrigin: false } },
  },
  preview: { port: 3200, proxy: { '/api': { target: apiTarget } } },
  build: {
    target: 'es2022',
    sourcemap: false,
    // No manualChunks: lazy routes split the bundle, and Monaco is only
    // imported by the lazily loaded editor component.
    chunkSizeWarningLimit: 4000,
  },
  worker: { format: 'es' },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.spec.ts', 'tests/components/**/*.spec.tsx'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/**/*.d.ts', 'src/features/editor/monaco.ts'],
      reporter: ['text-summary', 'html'],
    },
  },
})

/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Deze module bestaat alleen in Cloudflare. In tests staat er een kleine vervanger.
    alias: {
      'cloudflare:workers': fileURLToPath(new URL('./worker/test-workers.ts', import.meta.url)),
    },
    setupFiles: ['./src/test/setup.ts'],
    // De stijlbestanden worden niet verwerkt, behalve index.css: een test leest daar de sleepstijlen uit.
    css: { include: [/index\.css/] },
  },
})

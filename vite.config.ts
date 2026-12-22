/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // De stijlbestanden worden niet verwerkt, behalve index.css: een test leest daar de sleepstijlen uit.
    css: { include: [/index\.css/] },
  },
})

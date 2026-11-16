import { env } from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  // Give merge-request previews their own URL prefix; regular builds deploy at the site root.
  base: command === 'build' && env.CI_MERGE_REQUEST_IID
    ? `/mr-${env.CI_MERGE_REQUEST_IID}/`
    : '/',
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
  }
}))

import { env } from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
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
    // Playwright specs live in e2e/ and run with `npm run e2e`
    exclude: ['**/node_modules/**', 'e2e/**'],
    setupFiles: './src/setupTests.js',
    // MUI dialog and select tests take well under a second locally but can pass 5s on the shared CI runner
    testTimeout: 20000,
    // Tests expect relative /api URLs; a VITE_API_BASE_URL set for deploys (e.g. a CI variable) must not leak in
    env: { VITE_API_BASE_URL: '' },
  }
}))

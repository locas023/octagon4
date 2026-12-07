import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:3041',
    channel: process.env.CI ? 'chromium' : 'msedge',
    trace: 'retain-on-failure'
  },
  webServer: {
    command: 'node server/index.mjs',
    url: 'http://127.0.0.1:3041/api/health',
    reuseExistingServer: false,
    env: { PORT: '3041', DB_PATH: ':memory:' }
  }
})

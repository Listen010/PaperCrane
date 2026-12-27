import { defineConfig } from '@playwright/test'
const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:17496'
const channel = process.env.PW_CHANNEL
export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.ts/,
  timeout: 45_000,
  workers: 1,
  fullyParallel: false,
  expect: { timeout: 8000 },
  reporter: 'list',
  use: {
    actionTimeout: 7500,
    baseURL,
    viewport: { width: 1440, height: 900 },
    locale: 'zh-CN',
    headless: true,
    acceptDownloads: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
    launchOptions: { executablePath: process.env.PW_EXECUTABLE },
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'node tests/serve.mjs', url: baseURL + '/api/status', reuseExistingServer: false },
})

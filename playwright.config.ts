import { defineConfig, devices } from '@playwright/test'

// BASE_URL runs the suite against a deployed site (e.g. the live Pages URL) without a local server.
const remote = process.env.BASE_URL
const url = remote ?? 'http://localhost:4173/timespan/'

export default defineConfig({
  testDir: 'e2e',
  testIgnore: ['**/visual/**'],
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: url },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: remote
    ? undefined
    : {
        command: 'npm run build && npm run preview -- --port 4173',
        url,
        reuseExistingServer: !process.env.CI,
      },
})

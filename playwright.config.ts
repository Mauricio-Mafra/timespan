import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4173/timespan/'

export default defineConfig({
  testDir: 'e2e',
  testIgnore: ['**/visual/**'],
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: url },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173',
    url,
    reuseExistingServer: !process.env.CI,
  },
})

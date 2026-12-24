import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4173/timespan/'

// Run with: npx playwright test --config e2e/visual/playwright.visual.config.ts
// Excluded from the default `npm run e2e` via testIgnore in playwright.config.ts.
export default defineConfig({
  testDir: '.',
  testMatch: '**/*.visual.ts',
  outputDir: '../../test-results/visual-artifacts',
  reporter: 'list',
  use: { baseURL: url, viewport: { width: 1440, height: 900 } },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173',
    cwd: '../..',
    url,
    reuseExistingServer: true,
  },
})

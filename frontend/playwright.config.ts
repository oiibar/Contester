import { defineConfig, devices } from '@playwright/test'

// Two modes:
// - default: smoke.spec.ts against the Vite dev server, with the API mocked per
//   test (page.route);
// - E2E_BASE_URL set: every spec against a running stack (docker compose with
//   demo data); stack.spec.ts drives the real API and judge. No dev server.
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3200'
const fullStack = !!process.env.E2E_BASE_URL

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: !fullStack,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // E2E_CHANNEL=chrome uses the installed Google Chrome instead of Playwright's build.
      use: { ...devices['Desktop Chrome'], channel: process.env.E2E_CHANNEL },
    },
  ],
  webServer: fullStack
    ? undefined
    : {
        command: 'npm run dev',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
})

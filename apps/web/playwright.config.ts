import { defineConfig } from '@playwright/test'

/**
 * The app end to end, in a real browser: the installed Microsoft Edge (or Chrome with E2E_CHANNEL=chrome), so
 * nothing is downloaded. Run with `pnpm e2e`. Not part of `pnpm test`: it starts the dev server and a browser.
 */
const port = 5299

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}/`,
    channel: process.env.E2E_CHANNEL ?? 'msedge',
    viewport: { width: 1400, height: 1000 },
    trace: 'off',
  },
  webServer: {
    command: `pnpm exec vite --port ${port} --strictPort --bypass-lock`,
    url: `http://localhost:${port}/`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})

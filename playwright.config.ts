import { defineConfig, devices } from '@playwright/test'

// Dedicated port (not the `bun run dev` default 5173) so the suite never
// collides with a developer's already-running server; --strictPort makes
// Vite fail loudly instead of silently shifting ports.
const PORT = 4173
const baseURL = `http://127.0.0.1:${PORT}`

/**
 * Cross-browser gate: one spec suite, per-engine expectations.
 * `chromium` proves the built-in Prompt API (Gemini Nano) probe path with a
 * stubbed `window.LanguageModel`; firefox/webkit/mobile-chromium prove the
 * honest-failure + offline-basics path where no Prompt API exists.
 * See docs/TESTING.md and docs/BROWSERS_AND_MODELS.md.
 */
export default defineConfig({
  testDir: './tests/browser',
  // Specs use a `.browser.ts` suffix (matched here, not by Playwright's
  // default `*.spec.ts` glob) so `bun test` — whose discovery also matches
  // `*.spec.ts` — never tries to execute them outside the Playwright runner.
  testMatch: '**/*.browser.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 1 : undefined,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }]]
    : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    // Run Vite on Node (no --bun): `bun --bun vite` intermittently deadlocks
    // silently on Linux CI before printing "ready" (180s timeout, zero output),
    // while Node starts Vite in <1s.
    command: `bunx vite --port ${PORT} --strictPort --host 127.0.0.1`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
})

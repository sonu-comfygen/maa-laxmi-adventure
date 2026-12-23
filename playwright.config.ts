import { defineConfig } from '@playwright/test';
/** Runs against the production build (`npm run build` first) with its own throwaway database. See tests/e2e/server.mjs. */
export default defineConfig({
  testDir: 'tests/e2e', timeout: 40_000, workers: 3, retries: 0, reporter: [['list']],
  use: { baseURL: 'http://localhost:4410', channel: 'chrome', locale: 'en-IN', trace: 'retain-on-failure' },
  webServer: { command: 'node tests/e2e/server.mjs', url: 'http://localhost:4410/robots.txt', timeout: 60_000, reuseExistingServer: false, gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 } },
});

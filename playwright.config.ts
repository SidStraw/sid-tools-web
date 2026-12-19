import { defineConfig } from '@playwright/test';

// E2E_PORT lets parallel worktrees run their own preview server.
const port = Number(process.env.E2E_PORT ?? 4173);
const origin = `http://127.0.0.1:${port}/`;

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: true,
  retries: 0,
  timeout: 90_000,
  workers: 2,
  use: { baseURL: origin, browserName: 'chromium' },
  webServer: {
    command: `pnpm exec wrangler pages dev --ip 127.0.0.1 --port ${port} --show-interactive-dev-session=false`,
    url: origin,
    reuseExistingServer: false,
  },
});

import { defineConfig, devices } from '@playwright/test';

// End-to-end tests against the real Worker (wrangler dev on the built site, API included), so status codes,
// deep links and the API are the ones the live site serves. Build first: npm run build && npm run cf:prepare.
const PORT = 4391; // unusual port: other local projects use the common ones

export default defineConfig({
  testDir: 'e2e',
  retries: 0, // a flaky test should fail loudly, not pass on a second try
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx wrangler@4 dev --config .cloudflare/wrangler.json --port ${PORT} --ip 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

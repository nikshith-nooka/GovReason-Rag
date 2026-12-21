import { defineConfig, devices, type Project } from '@playwright/test';

// End-to-end tests against the real Worker (wrangler dev on the built site, API included), so status codes,
// deep links and the API are the ones the live site serves. Build first: npm run build && npm run cf:prepare.
// PW_BROWSER=chromium|webkit|firefox runs only that engine's projects (CI runs one job per engine).
const PORT = 4391; // unusual port: other local projects use the common ones
const desktop = (width: number, height: number) => ({ ...devices['Desktop Chrome'], viewport: { width, height } });

// The 9-device matrix. Each device runs in its own engine (iPhone/iPad = WebKit, Android/desktop = Chromium).
const DEVICES: Record<string, Project['use']> = {
  'iphone-se': devices['iPhone SE'],
  'iphone-15': devices['iPhone 15'],
  'pixel-7': devices['Pixel 7'],
  'galaxy-s24': devices['Galaxy S24'],
  'ipad-7': devices['iPad (gen 7)'],
  'ipad-landscape': devices['iPad (gen 7) landscape'],
  'desktop-1366': desktop(1366, 768),
  'desktop-1920': desktop(1920, 1080),
  'desktop-2560': desktop(2560, 1440),
};
const engine = (use: any): string => use?.browserName ?? use?.defaultBrowserType ?? 'chromium';

const projects: Project[] = [
  ...Object.entries(DEVICES).map(([name, use]) => ({ name, use, testIgnore: /(api|visual)\.spec\.ts/ })),
  // Firefox: desktop 1366. The local Firefox build fails on the owner's Mac, so this one counts from CI (ubuntu).
  { name: 'firefox-1366', use: { ...devices['Desktop Firefox'], viewport: { width: 1366, height: 768 } }, testIgnore: /(api|visual)\.spec\.ts/ },
  { name: 'api', use: {}, testMatch: /api\.spec\.ts/ },
  { name: 'visual', use: desktop(1366, 768), testMatch: /visual\.spec\.ts/ },
];

export default defineConfig({
  testDir: 'e2e',
  retries: 0, // a flaky test should fail loudly, not pass on a second try
  reporter: [['list'], ['junit', { outputFile: 'reports/junit-e2e.xml' }], ['html', { open: 'never' }]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  projects: process.env.PW_BROWSER ? projects.filter(p => engine(p.use) === process.env.PW_BROWSER) : projects,
  webServer: {
    command: `npx wrangler@4 dev --config .cloudflare/wrangler.json --port ${PORT} --ip 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});

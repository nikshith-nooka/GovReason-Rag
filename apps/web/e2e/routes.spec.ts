import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures';
import { PAGES, PATHS } from '../src/lib/pages';

for (const path of PATHS) {
  test(`deep link ${path} opens its own screen`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(path === '/' ? PAGES[path].title : `${PAGES[path].title} · GovReason`);
    await expect(page.getByRole('heading', { name: 'There is nothing on this page' })).toHaveCount(0);
    await page.reload();
    await expect(page).toHaveTitle(/GovReason/);
  });
}

for (const path of ['/admin', '/login', '/evaluation', '/no-such-page']) {
  test(`${path} is a real 404`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(404);
    await expect(page).toHaveTitle('Page not found · GovReason');
    await expect(page.getByRole('heading', { name: 'There is nothing on this page' })).toBeVisible();
  });
}

test('/api/x and a missing file are plain 404s', async ({ request }) => {
  expect((await request.get('/api/x')).status()).toBe(404);
  expect((await request.get('/missing.js')).status()).toBe(404);
});

// Issue #33: the app's scripts are requested only after the first paint (cloudflare/prepare.mjs), so they are not on the
// LCP path. The app still starts (it sets fonts-ready), and each script and font is fetched once.
for (const path of ['/', '/assistant']) {
  test(`${path} paints before the app runs, and each script loads once`, async ({ page, request }) => {
    const html = await (await request.get(path)).text();
    expect(html).not.toMatch(/<script src="\/_next\/static\/chunks\/[^"]+" async/);
    expect(html).not.toMatch(/<link rel="preload" as="script"[^>]*href="\/_next\/static\/chunks\//);
    expect(html).toContain('first-contentful-paint');
    const fetched: string[] = [];
    page.on('request', r => { if (/\/_next\/static\/(chunks\/[^/]+\.js|media\/.+\.woff2)$/.test(r.url())) fetched.push(new URL(r.url()).pathname); });
    await page.goto(path);
    await expect(page.locator('html')).toHaveClass(/fonts-ready/);
    await page.evaluate(() => document.fonts.ready);
    expect(fetched.length).toBeGreaterThan(0);
    expect(fetched).toEqual([...new Set(fetched)]);
  });
}

// A browser that supports paint timing but never reports the first paint (WebKit has been seen to) still starts the app.
test('the app starts within 2 s even if the first paint is never reported', async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.PerformanceObserver;
    class Silent { observe() {} disconnect() {} takeRecords() { return []; } static get supportedEntryTypes() { return Real.supportedEntryTypes; } }
    (window as any).PerformanceObserver = Silent;
  });
  const start = Date.now();
  await page.goto('/assistant');
  await expect(page.locator('html')).toHaveClass(/fonts-ready/);
  const took = Date.now() - start;
  expect(took).toBeGreaterThan(1_400); // the stub worked: the 1.5 s timer started the app, not the paint
  expect(took).toBeLessThan(2_500);
});

test('menu links change the address', async ({ page }) => {
  await page.goto('/dashboard');
  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('heading', { level: 1, name: 'About GovReason' })).toBeVisible();
});

test('a question gets an answer with its source labelled', async ({ page }) => {
  await page.goto('/assistant?q=' + encodeURIComponent('I am a farmer in Haryana. Can I get a solar pump for irrigation at a 75% subsidy?'));
  await expect(page.getByTestId('source-label').first()).toContainText('Retrieval: BM25 keyword search', { timeout: 15_000 });
  await expect(page.getByTestId('source-label').first()).toContainText('no LLM');
});

test.describe('API errors', () => {
  test.use({ allowErrors: /status of 503/ });
  test('an API error shows an icon and words', async ({ page }) => {
  await page.route('**/api/chat', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{"detail":"Service unavailable"}' }));
  await page.goto('/assistant?q=hello');
  const alert = page.getByTestId('error').first();
  await expect(alert).toContainText('could not be answered');
  await expect(alert.locator('svg').first()).toBeVisible();
  await expect(alert.getByRole('button', { name: 'Retry' })).toBeVisible();
  });
});

test('Your data exports and deletes the theme choice', async ({ page }) => {
  await page.goto('/your-data');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export (JSON)' }).click();
  const file = await (await download).path();
  const data = JSON.parse(readFileSync(file, 'utf8'));
  expect(data.browser_storage).toEqual({ 'govreason-theme': 'dark' });
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByRole('status')).toContainText('Deleted');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('About shows the measured retrieval table', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByTestId('retrieval-table')).toContainText("BM25, other states' schemes dropped when your state is known (shipped)");
  await expect(page.getByTestId('retrieval-table')).toContainText('Keyword overlap (baseline)');
});

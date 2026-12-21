// Shared setup: after goto, waits for the app to start and for the page's own /api calls, and fails a test on a console error or page error
// (the 404 page's own "Failed to load resource" for its document is the only expected one).
import { test as base, expect, type Page, type Request } from '@playwright/test';

export const test = base.extend<{ problems: string[]; api: void; allowErrors: RegExp | null }>({
  // A test that expects an error answer names it here (one RegExp).
  allowErrors: [null, { option: true }],
  api: [async ({ page }, use) => {
    const inFlight = new Set<Request>();
    const isApi = (r: Request) => ['fetch', 'xhr'].includes(r.resourceType()) && new URL(r.url()).pathname.startsWith('/api/');
    page.on('request', r => { if (isApi(r)) inFlight.add(r); });
    page.on('requestfinished', r => inFlight.delete(r));
    page.on('requestfailed', r => inFlight.delete(r));
    const goto = page.goto.bind(page);
    page.goto = async (...args: Parameters<Page['goto']>) => {
      const res = await goto(...args);
      // The app loads after the first paint (issue #33), so wait until it runs (it sets fonts-ready) before using the page.
      await page.waitForFunction(() => document.documentElement.classList.contains('fonts-ready'));
      for (let quiet = 0; quiet < 6;) { await new Promise(r => setTimeout(r, 25)); quiet = inFlight.size ? 0 : quiet + 1; }
      return res;
    };
    await use();
  }, { auto: true }],
  problems: [async ({ page, allowErrors }, use) => {
    const problems: string[] = [];
    page.on('pageerror', e => problems.push(`page error: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/status of 404/.test(m.text()) && !(allowErrors && allowErrors.test(m.text()))) problems.push(`console: ${m.text()}`); });
    await use(problems);
    expect(problems).toEqual([]);
  }, { auto: true }],
});
export { expect };

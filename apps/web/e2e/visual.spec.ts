// Visual regression on the key screens (desktop 1366, Chromium). Baselines per platform in e2e/visual.spec.ts-snapshots/.
// Update: npx playwright test --project=visual --update-snapshots (Linux baselines: run in the Playwright Docker image).
import { test, expect } from './fixtures';

const SCREENS: [string, string][] = [['home', '/'], ['about', '/about'], ['your-data', '/your-data'], ['eligibility', '/eligibility'], ['not-found', '/no-such-page']];

for (const scheme of ['light', 'dark'] as const) {
  for (const [name, path] of SCREENS) {
    test(`${name} ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`${name}-${scheme}.png`, { fullPage: true });
    });
  }
}

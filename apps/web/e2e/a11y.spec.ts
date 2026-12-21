// axe on every screen (and the 404 page), light and dark: no serious or critical issue.
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';
import { PATHS } from '../src/lib/pages';

for (const scheme of ['light', 'dark'] as const) {
  for (const path of [...PATHS, '/no-such-page']) {
    test(`axe ${scheme} ${path}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path);
      // Let the one-off entrance animations finish (the home cards fade in); the looping ambient ones never end.
      await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished)));
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const bad = violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map(v => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    });
  }
}

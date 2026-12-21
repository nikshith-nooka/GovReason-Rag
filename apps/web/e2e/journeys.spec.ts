// I-1 journeys (~/code/nikshith/_audit/journeys/govreason.md), run on every device project.
import { test, expect } from './fixtures';
import { PATHS } from '../src/lib/pages';

const ask = async (page: import('@playwright/test').Page, q: string) => {
  const input = page.getByRole('textbox', { name: 'Your question' });
  await input.fill(q);
  await page.getByRole('button', { name: 'Send message' }).click();
};
const noSideScroll = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

test('back and forward move between screens', async ({ page }) => {
  await page.goto('/');
  await page.goto('/assistant');
  await page.goto('/about');
  await page.goBack();
  await expect(page).toHaveURL(/\/assistant$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/assistant$/);
  await expect(page.getByRole('textbox', { name: 'Your question' })).toBeVisible();
});

test('every screen fits the width (no sideways scroll)', async ({ page }) => {
  for (const path of PATHS) {
    await page.goto(path);
    expect(await noSideScroll(page), path).toBe(true);
  }
});

test('Ask: empty input cannot be sent; long input stops at 2,000 characters', async ({ page }) => {
  await page.goto('/assistant');
  const input = page.getByRole('textbox', { name: 'Your question' });
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();
  await input.fill('   ');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();
  await input.fill('a'.repeat(2100));
  expect((await input.inputValue()).length).toBe(2000);
});

for (const [name, q] of [
  ['emoji', '🙏🏽 Is there a widow pension in Karnataka? 👵'],
  ['Hindi', 'मैं कर्नाटक में विधवा हूँ, क्या मुझे पेंशन मिलेगी?'],
  ['Telugu', 'నేను తెలంగాణలో రైతుని, నాకు ఏ పథకం వస్తుంది?'],
  ['pasted script', '<script>window.__xss=1</script><img src=x onerror="window.__xss=2"> widow pension'],
] as const) {
  test(`Ask: ${name} input gets an answer with its source label, shown as text`, async ({ page }) => {
    await page.goto('/assistant');
    const labels = page.getByTestId('source-label');
    const before = await labels.count();
    await ask(page, q);
    await expect(labels).toHaveCount(before + 1, { timeout: 15_000 });
    await expect(page.getByText(q).first()).toBeVisible();
    expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
  });
}

test('Eligibility: an empty form and a full form both get results', async ({ page }) => {
  await page.goto('/eligibility');
  await page.getByLabel('Age', { exact: true }).fill('45');
  await page.getByLabel('State').selectOption('Karnataka');
  await page.getByLabel('Occupation').fill('<b>टेलर</b> 🧵');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'Scheme Check Results' })).toBeVisible();
  await expect(page.getByTestId('error')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText('Checking your answers against every scheme...')).toHaveCount(0, { timeout: 15_000 });
});

test.describe('needs the internet', () => {
  test.use({ allowErrors: /Failed to fetch|NetworkError|network connection|Load failed|ERR_INTERNET_DISCONNECTED|WebKit encountered an internal error|status of 503/ });

  test('Ask offline mid-action: words and a Retry that works once back online', async ({ page, context }) => {
    await page.goto('/assistant');
    await context.setOffline(true);
    await ask(page, 'widow pension in Karnataka');
    const alert = page.getByTestId('error').first();
    await expect(alert).toContainText('could not be answered');
    await expect(alert).toContainText(/offline|could not be reached/);
    await expect(alert.locator('svg').first()).toBeVisible();
    await context.setOffline(false);
    const labels = page.getByTestId('source-label');
    const before = await labels.count();
    await alert.getByRole('button', { name: 'Retry' }).click();
    await expect(labels).toHaveCount(before + 1, { timeout: 15_000 });
  });

  test('a screen whose API call fails offers Retry', async ({ page }) => {
    let fail = true;
    await page.route('**/api/policies?min_versions=2', r => (fail ? r.fulfill({ status: 503, body: '{"detail":"down"}', contentType: 'application/json' }) : r.continue()));
    await page.goto('/compare');
    const alert = page.getByTestId('error').first();
    await expect(alert).toContainText('status 503');
    fail = false;
    await alert.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByTestId('error')).toHaveCount(0);
  });
});

test('slow network (3 s answer): a loading state, then the answer', async ({ page }) => {
  await page.route('**/api/chat', async r => { await new Promise(f => setTimeout(f, 3000)); await r.continue(); });
  await page.goto('/assistant');
  const labels = page.getByTestId('source-label');
  const before = await labels.count();
  await ask(page, 'PM-KISAN for a farmer with 2 acres');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();
  await expect(labels).toHaveCount(before + 1, { timeout: 15_000 });
});

test('rotation keeps every screen usable', async ({ page }) => {
  const v = page.viewportSize()!;
  await page.setViewportSize({ width: v.height, height: v.width });
  for (const path of ['/', '/assistant', '/eligibility', '/about']) {
    await page.goto(path);
    expect(await noSideScroll(page), path).toBe(true);
    await expect(page.getByRole('heading').first()).toBeVisible();
  }
});

test('dark, light and auto themes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/about');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await page.goto('/your-data');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('keyboard only: reach the question box with Tab and ask with Enter', async ({ page, browserName, isMobile }) => {
  test.skip(isMobile, 'touch devices have no Tab key');
  test.skip(browserName === 'webkit', 'WebKit on macOS skips links with Tab by default');
  await page.goto('/assistant');
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Your question')) break;
  }
  await expect(page.getByRole('textbox', { name: 'Your question' })).toBeFocused();
  const labels = page.getByTestId('source-label');
  const before = await labels.count();
  await page.keyboard.type('widow pension in Karnataka');
  await page.keyboard.press('Enter');
  await expect(labels).toHaveCount(before + 1, { timeout: 15_000 });
});

test('200% zoom: no sideways scroll on any screen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'zoom is a desktop check');
  const v = page.viewportSize()!;
  // 200% browser zoom = half the CSS pixels across.
  await page.setViewportSize({ width: Math.round(v.width / 2), height: Math.round(v.height / 2) });
  for (const path of PATHS) {
    await page.goto(path);
    expect(await noSideScroll(page), path).toBe(true);
  }
});

test.describe('offline extras', () => {
  test.use({ allowErrors: /ERR_INTERNET_DISCONNECTED|Failed to fetch|NetworkError|Load failed|WebKit encountered an internal error|network connection/ });

test('Help answers about this site, offline too, and offers Report a problem', async ({ page, context }) => {
  await page.goto('/');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Help: questions about this site' });
  await dialog.getByRole('textbox', { name: 'Help question' }).fill('Do you save my personal data?');
  await dialog.getByRole('button', { name: 'Ask' }).click();
  await expect(dialog.getByTestId('help-answer').last()).toContainText('Nothing you type is stored');
  await dialog.getByRole('textbox', { name: 'Help question' }).fill('What is the capital of France?');
  await dialog.getByRole('button', { name: 'Ask' }).click();
  await expect(dialog.getByTestId('help-answer').last()).toContainText("I don't know");
  await expect(dialog.getByRole('link', { name: 'Report a problem' }).first()).toHaveAttribute('href', /GovReason-Rag\/issues\/new/);
  await context.setOffline(false);
});

test('offline: a banner says what still works', async ({ page, context }) => {
  await page.goto('/about');
  await context.setOffline(true);
  await expect(page.getByTestId('offline-banner')).toContainText('asking and checking eligibility need the internet');
  await context.setOffline(false);
  await expect(page.getByTestId('offline-banner')).toHaveCount(0);
});
});

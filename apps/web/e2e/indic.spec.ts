// Hindi and Telugu: the language menu, the machine-translation notice, Hindi questions on Ask, and the voice button.
// The voice model itself (about 41 MB from huggingface.co) is not downloaded here; it was checked by hand with a fake mic.
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';

test('choosing Hindi translates Life events, says it is a machine translation, and is remembered', async ({ page }) => {
  await page.goto('/life-events');
  await page.getByTestId('lang-picker').selectOption('hi');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('आपके जीवन में क्या हुआ?');
  await expect(page.getByTestId('translation-notice')).toContainText('Machine-written translation, not reviewed');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await page.goto('/what-if');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('अगर कुछ बदल जाए तो?');
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await page.getByTestId('lang-picker').selectOption('en');
  await expect(page.getByTestId('translation-notice')).toHaveCount(0);
});

test('Telugu mic note warns that voice is poor in Telugu', async ({ page }) => {
  await page.goto('/life-events');
  await page.getByTestId('lang-picker').selectOption('te');
  // The Speak button is hidden where the browser cannot record (Linux WebKit in CI has no MediaRecorder/getUserMedia).
  const canRecord = await page.evaluate(() => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
  if (!canRecord) { await expect(page.getByTestId('mic')).toHaveCount(0); return; }
  await expect(page.getByTestId('mic')).toBeVisible();
  await expect(page.getByTestId('mic-poor')).toBeVisible();
});

test('a Hindi question on Ask shows how it was read, with the weak-result warning', async ({ page }) => {
  await page.goto('/assistant');
  await page.getByRole('textbox', { name: 'Your question' }).fill('मैं तेलंगाना में रहता हूँ, उम्र 65 साल, विधवा पेंशन');
  await page.getByRole('button', { name: 'Send message' }).click();
  const read = page.getByTestId('understood-as');
  await expect(read).toContainText('telangana', { timeout: 15_000 });
  await expect(read).toContainText('widow pension');
  await expect(read).toContainText('much less often than English');
});

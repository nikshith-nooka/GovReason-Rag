// What-if (/what-if) and help when the answer is no (Ask and Life events).
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';

test('turning 60 shows schemes that open, with counts before and after', async ({ page }) => {
  await page.goto('/what-if');
  await page.getByLabel('State').selectOption('Telangana');
  await page.getByLabel('Age (years)').fill('45');
  await page.getByLabel('Indian citizen?').selectOption('yes');
  await page.getByRole('button', { name: 'I turn 60' }).click();
  await expect(page.getByLabel('New value')).toHaveValue('60');
  await page.getByRole('button', { name: 'See what changes' }).click();
  await expect(page.getByTestId('what-if-summary')).toContainText(/If your age becomes 60: \d+ → \d+ schemes/, { timeout: 15_000 });
  await expect(page.getByTestId('what-if-open')).toContainText(/Open: [1-9]\d*/);
  await expect(page.getByTestId('source-label')).toContainText('Verdict: written rules');
});

test('no new value means a clear message, not a request', async ({ page }) => {
  await page.goto('/what-if');
  await page.getByRole('button', { name: 'I move to another state' }).click();
  await page.getByRole('button', { name: 'See what changes' }).click();
  await expect(page.getByTestId('error')).toContainText('Choose the new value first.');
});

test('a "Not eligible" answer explains the rule in plain words and offers drafts and verified portals', async ({ page, context, browserName }) => {
  await page.goto('/assistant');
  await page.getByRole('textbox', { name: 'Your question' }).fill('Am I eligible for PMAY? I live in urban Delhi, my income is 20 lakh a year');
  await page.getByRole('button', { name: 'Send message' }).click();
  const help = page.getByTestId('when-no').first();
  await expect(help).toBeVisible({ timeout: 15_000 });
  await expect(help).toContainText(/Your family's income in a year \(₹20,00,000\) is above this scheme's limit/);
  await help.getByRole('button', { name: 'Draft an RTI request' }).click();
  await expect(help.getByRole('textbox')).toHaveValue(/Right to Information Act, 2005/);
  await expect(help.getByRole('link', { name: /RTI Online/ })).toHaveAttribute('href', 'https://rtionline.gov.in/');
  await help.getByRole('button', { name: 'Draft a grievance' }).click();
  await expect(help.getByRole('link', { name: /CPGRAMS/ })).toHaveAttribute('href', 'https://pgportal.gov.in/');
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await help.getByRole('button', { name: 'Copy' }).click();
    await expect(help.getByRole('button', { name: 'Copied' })).toBeVisible();
  }
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id)).toEqual([]);
});

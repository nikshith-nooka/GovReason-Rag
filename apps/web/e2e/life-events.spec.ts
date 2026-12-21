// Life events (/life-events): typed (English, Hindi, Telugu) or picked, then schemes with verdicts and source labels.
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';

for (const [lang, text, label] of [
  ['English', 'I lost my job last month', 'I lost my job'],
  ['Hindi', 'मेरे पति का देहांत हो गया', 'My husband died'],
  ['Telugu', 'నేను రైతును, మూడు ఎకరాల పొలం ఉంది', 'I started farming'],
] as const) {
  test(`typing an event in ${lang} guesses it with the model's confidence`, async ({ page }) => {
    await page.goto('/life-events');
    await page.getByLabel('Say it in your words').fill(text);
    await page.getByRole('button', { name: 'Find my event' }).click();
    const guess = page.getByTestId('event-guess');
    await expect(guess).toContainText(label);
    await expect(guess.getByTestId('source-label')).toContainText(/Model: life-event classifier \(ours\), \d+% sure/);
    await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-pressed', 'true');
  });
}

test('picking an event and giving details lists schemes with verdicts, sources and the disclaimer', async ({ page }) => {
  await page.goto('/life-events');
  await page.getByRole('button', { name: 'I started farming' }).click();
  await page.getByLabel('State').selectOption('Telangana');
  await page.getByLabel('Age (years)').fill('40');
  await page.getByRole('button', { name: /Show schemes for/ }).click();
  await expect(page.getByTestId('event-total')).toContainText(/\d+ schemes match/, { timeout: 15_000 });
  await expect(page.getByTestId('event-scheme').first()).toBeVisible();
  await expect(page.getByText('From the event you chose we took: whether you farm = yes')).toBeVisible();
  await expect(page.getByText(/Not an official eligibility decision/)).toBeVisible();
  await expect(page.getByTestId('source-label').last()).toContainText('Verdict: written rules');
  const before = await page.getByTestId('event-scheme').count();
  const more = page.getByRole('button', { name: /^Show \d+ more/ });
  if (await more.count()) {
    await more.click();
    await expect(page.getByTestId('event-scheme')).not.toHaveCount(before);
  }
});

test('gibberish is not forced into an event', async ({ page }) => {
  await page.goto('/life-events');
  await page.getByLabel('Say it in your words').fill('qwzx');
  await page.getByRole('button', { name: 'Find my event' }).click();
  await expect(page.getByTestId('event-unsure')).toBeVisible();
});

test('life events with results has no serious axe issue', async ({ page }) => {
  await page.goto('/life-events');
  await page.getByRole('button', { name: 'We are having a baby' }).click();
  await page.getByRole('button', { name: /Show schemes for/ }).click();
  await expect(page.getByTestId('event-scheme').first()).toBeVisible({ timeout: 15_000 });
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id)).toEqual([]);
});

test('results come with one document checklist and a combine table that says "Not verified" when unsure', async ({ page }) => {
  await page.goto('/life-events');
  await page.getByRole('button', { name: 'A marriage in the family' }).click();
  await page.getByLabel('State').selectOption('Telangana');
  await page.getByRole('button', { name: /Show schemes for/ }).click();
  const plan = page.getByTestId('document-plan');
  await expect(plan).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('most-useful')).toContainText(/Most useful: .+, needed by \d+ of \d+ schemes/);
  await expect(plan.getByRole('listitem').first()).toBeVisible();
  const table = page.getByTestId('combine-table');
  await expect(table.getByRole('table')).toBeVisible();
  await expect(table.getByText('Not verified').first()).toBeVisible();
});

import { expect, test } from '@playwright/test';

test('the fan archive explains provenance without calling a fan story a theory', async ({ page }) => {
  await page.goto('/field-notes/');
  const panel = page.locator('#archive-panel');
  await expect(panel.locator('.fan-directory-intro')).toContainText('Fan-written');
  const key = panel.locator('details.evidence-key');
  await expect(key).toHaveJSProperty('open', false);
  await key.locator('summary').click();
  for (const label of ['Book canon', 'Film canon', 'Companion material', 'Script draft', 'Stage adaptation', 'Inference', 'Fan theory', 'Fan-written']) {
    await expect(key.getByText(label, { exact: true })).toBeVisible();
  }
  expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('a screenplay-only tribute is not labeled film canon', async ({ page }) => {
  await page.goto('/games/73/');
  const file = page.locator('#archive-panel');
  await file.locator('summary').filter({hasText:'Tributes by district'}).click();
  const draft = file.getByRole('link', {name:/Prospero/}).first();
  await expect(draft).toContainText('Script draft');
  await draft.click();
  await expect(page.locator('.record-kicker')).toContainText('Script draft');
});

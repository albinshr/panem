import { expect, test } from '@playwright/test';

test('a victor with no known Games year keeps the victory', async ({ page }) => {
  await page.goto('/people/woof/');
  const panel = page.locator('#archive-panel');
  const record = panel.locator('.dossier-ledger > div').filter({ has: page.getByText('Victory record', { exact: true }) });
  await expect(record.locator('dd')).toHaveText(/Victor\s*Year unknown/);
  await expect(panel.getByRole('figure', { name: /Woof.*district engraving: Textiles/i })).toBeVisible();
});

test('a supporting character has a source and no arena score', async ({ page }) => {
  await page.goto('/people/primrose-everdeen/');
  const panel = page.locator('#archive-panel');
  await expect(panel.getByRole('heading', { name: 'Primrose Everdeen' })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Primrose Everdeen', exact: true })).toHaveAttribute('href', /oldid=\d+/);
  await expect(panel.getByRole('heading', { name: 'Score sheet' })).toHaveCount(0);
  await expect(panel.getByText('Recorded kills', { exact: true })).toHaveCount(0);
});

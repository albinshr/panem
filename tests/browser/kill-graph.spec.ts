import { expect, test } from '@playwright/test';

test('74th Games kill graph links nodes to the same tribute records and preserves uncertainty', async ({ page }) => {
  await page.goto('/games/74/', { waitUntil: 'networkidle' });
  const section = page.locator('#record-kill-graph');
  await expect(section.getByRole('heading', { name: /kill relationships/i })).toBeVisible();
  const graphVisible = (page.viewportSize()?.width ?? 0) > 520;
  await expect(section.locator('svg.kill-graph')).toHaveCount(1);
  if (graphVisible) await expect(section.locator('svg.kill-graph')).toBeVisible();
  else await expect(section.locator('svg.kill-graph')).toBeHidden();
  await expect(section.locator('.kill-edge-list li')).toHaveCount(8);
  await expect(section.locator('.kill-edge-list')).toContainText('Katniss Everdeen killed Cato');
  await expect(section.locator('.kill-edge-list')).toContainText('Cato killed Thresh');
  await expect(section.locator('.kill-edge-list .uncertain-mark')).toHaveCount(1);

  if (graphVisible) {
    await section.getByRole('button', { name: 'Marvel. Open tribute record' }).click();
  } else {
    await section.locator('.kill-edge-list').getByRole('link', { name: 'Marvel', exact: true }).first().click();
  }
  await expect(page).toHaveURL(/\/tributes\/074-marvel\/$/);
  await expect(page.getByRole('heading', { name: 'Marvel', exact: true }).first()).toBeVisible();
});

test('sparse Games use the equivalent text list without inventing a graph', async ({ page }) => {
  await page.goto('/games/73/', { waitUntil: 'networkidle' });
  const section = page.locator('#record-kill-graph');
  await expect(section).toBeVisible();
  await expect(section.locator('svg.kill-graph')).toHaveCount(0);
  await expect(section.locator('.kill-edge-list li')).toHaveCount(1);
  await expect(section.locator('.kill-edge-list')).toContainText('District 2 male victor killed District 10 male');
});

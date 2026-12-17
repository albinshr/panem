import { expect, test } from '@playwright/test';

test('the fan canon switch hides fan accounts and keeps the preference', async ({ page }) => {
  await page.goto('/games/15/');
  const panel = page.locator('#archive-panel');
  await expect(panel.locator('#fan-chronicle')).toContainText('Tilley Cutler');

  const toggle = page.getByRole('switch', { name: 'Show fan-written accounts' });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(panel.locator('#fan-chronicle')).toHaveCount(0);
  await expect(panel.locator('.file-stamp')).toContainText('No book or released-film account is on file');

  await page.locator('details.explore-menu summary').click();
  await expect(page.getByRole('link', { name: 'Fan archive' })).toHaveCount(0);
  await page.locator('details.explore-menu').getByRole('link', { name: 'Games', exact: true }).click();
  await expect(panel.locator('h1')).toHaveText('Games');
  await expect(panel).toContainText('Fan-written accounts are hidden');
  const fifteenth = panel.locator('li').filter({ has: page.getByRole('link', { name: /^15th Hunger Games/ }) });
  await expect(fifteenth).toContainText('No book or film account on file');
  await expect(fifteenth).not.toContainText('Fan-written');

  await page.getByLabel('Search the archives').fill('Tilley Cutler');
  await expect(page.locator('.search-result').filter({ hasText: 'Tilley Cutler' })).toHaveCount(0);

  await expect(page.locator('.ruler-year').nth(14)).toHaveAttribute('title', /No book or film file/);
  await page.reload();
  await expect(panel).toContainText('Fan-written accounts are hidden');
});

test('the timeline names the exact evidence instead of calling every adaptation canon', async ({ page }) => {
  await page.goto('/');
  const year = (n: number) => page.locator('.ruler-year').nth(n - 1);
  await expect(year(74)).toHaveAttribute('title', /Book canon/);
  await expect(year(74)).toHaveClass(/is-canon/);
  await expect(year(8)).toHaveAttribute('title', /Film canon/);
  await expect(year(8)).toHaveClass(/is-canon/);
  await expect(year(38)).toHaveAttribute('title', /Companion material/);
  await expect(year(38)).not.toHaveClass(/is-canon/);
  await expect(year(72)).toHaveAttribute('title', /Script draft/);
  await expect(year(72)).not.toHaveClass(/is-canon/);
  await expect(year(63)).toHaveAttribute('title', /Inference/);
  await expect(year(63)).not.toHaveClass(/is-canon/);
});

test('a hidden fan tribute explains the setting and can be enabled', async ({ page }) => {
  await page.goto('/games/15/');
  await page.getByRole('switch', { name: 'Show fan-written accounts' }).click();
  await page.goto('/tributes/fan-g015-d09-2/');

  const panel = page.locator('#archive-panel');
  await expect(panel.locator('h1')).toHaveText('Fan canon is hidden');
  await expect(panel).toContainText('not part of the books or released films');
  await expect(page).toHaveTitle(/Fan canon hidden/);
  await panel.getByRole('button', { name: 'Turn on fan canon' }).click();
  await expect(panel.locator('h1')).toHaveText('Tilley Cutler');
  await expect(panel).toContainText('Fan canon');
  await expect(page).toHaveTitle(/Tilley Cutler/);
});

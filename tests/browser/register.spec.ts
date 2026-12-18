import { expect, test } from '@playwright/test';

test('a tribute without a separate person file is in the People register', async ({ page }) => {
  await page.goto('/people/');
  const panel = page.locator('#archive-panel');
  await panel.getByRole('searchbox', { name: 'Filter people' }).fill('Rue');
  await panel.getByRole('link', { name: /Rue.*District 11.*Games 74/i }).click();
  await expect(page).toHaveURL(/\/tributes\/074-rue\/$/);
  await expect(page.locator('#panel-heading')).toHaveText('Rue');
});

test('the year ruler opens a game file with mentor links and revision citations', async ({ page }) => {
  await page.goto('/games/1/');
  const ruler = page.locator('.year-ruler');
  const first = ruler.getByRole('link', { name: /^1: / });
  await first.focus();
  await first.press('End');
  await ruler.getByRole('link', { name: /^75: / }).press('ArrowLeft');
  const year = ruler.getByRole('link', { name: /^74: 74th Hunger Games\./ });
  await expect(year).toBeFocused();
  await year.press('Enter');
  const panel = page.locator('#archive-panel');
  await expect(panel.getByRole('heading', { name: 'The reaping' })).toBeVisible();
  await panel.locator('summary').filter({ hasText: 'Mentors' }).click();
  await expect(panel.locator('a[href="/people/haymitch-abernathy/"]').first()).toBeVisible();
  await expect(panel.locator('a[href*="thehungergames.fandom.com/wiki/"]').first()).toBeAttached();
  await expect(panel.locator('a[href*="oldid="]')).toHaveCount(0);
});

test('the Games register labels primary and fan coverage and filters without losing sorting controls', async ({ page }) => {
  await page.goto('/games/');
  const panel = page.locator('#archive-panel');
  const rows = panel.locator('.index-list li');
  await expect(rows).toHaveCount(75);

  for (const row of await rows.all()) {
    await expect(row.locator('.coverage-tag--primary')).toHaveCount(1);
    await expect(row.locator('.coverage-tag--fan')).toHaveCount(1);
  }

  const first = rows.first();
  await expect(first.locator('.coverage-tag--primary')).toHaveText('Detailed file');
  await expect(first.locator('.coverage-tag--fan')).toHaveText('Fan edition');

  const year26 = rows.nth(25);
  await expect(year26).toContainText('26th Hunger Games');
  await expect(year26.locator('.coverage-tag--primary')).toHaveText('No primary account');
  await expect(year26.locator('.coverage-tag--fan')).toHaveText('Fan victor index');

  const detailedCount = await panel.locator('.coverage-tag--detailed-file').count();
  await panel.locator('.facet-field', { hasText: 'Primary coverage' }).locator('select').selectOption('detailed-file');
  await expect(rows).toHaveCount(detailedCount);
  await expect(panel.getByLabel('Sort by')).toBeVisible();
  await expect(rows.first().locator('.coverage-tag--primary')).toHaveText('Detailed file');

  await panel.locator('.facet-field', { hasText: 'Primary coverage' }).locator('select').selectOption('');
  await panel.locator('.facet-field', { hasText: 'Fan coverage' }).locator('select').selectOption('victor-index');
  const victorIndexCount = await rows.count();
  expect(victorIndexCount).toBeGreaterThan(0);
  expect(victorIndexCount).toBeLessThan(75);
  for (const row of await rows.all()) await expect(row.locator('.coverage-tag--fan')).toHaveText('Fan victor index');
});

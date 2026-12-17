import { expect, test } from '@playwright/test';

const PASSPORT_KEY = 'panem-archive-passport-v1';

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    if (!window.localStorage.getItem(key)) {
      window.localStorage.setItem(key, JSON.stringify({ visited: ['district:capitol'] }));
    }
  }, PASSPORT_KEY);
});

test('visited districts are stamped immediately, persist, and include the Capitol', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.legacy-region.district-capitol.visited')).toHaveCount(1);
  await expect(page.locator('.legacy-labels .visited-stamp')).toHaveCount(1);
  await expect(page.locator('.legacy-labels .visited-stamp.capitol .stamp-diamond')).toHaveCount(1);
  await expect(page.locator('.legacy-region.district-12.visited')).toHaveCount(0);

  const district12 = page.getByRole('button', { name: /^District 12,/ });
  await expect(district12).toHaveAttribute('aria-label', /Open district record/);
  await district12.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel-heading')).toHaveText(/District 12/i);
  await expect(page.locator('.legacy-region.district-12.visited')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^District 12,.*Archive record visited/ })).toHaveCount(1);
  await expect(page.locator('.legacy-labels .visited-stamp')).toHaveCount(2);
  await expect(page.locator('.legacy-labels .visited-stamp:not(.capitol) .stamp-circle')).toHaveCount(1);
  await expect.poll(() => page.evaluate((key) => window.localStorage.getItem(key), PASSPORT_KEY)).toContain('district:12');

  await page.getByRole('button', { name: 'North America', exact: true }).click();
  await expect(page.locator('.district-label-layer .visited-stamp')).toHaveCount(2);
  await expect(page.locator('.district-label-layer .visited-stamp.capitol .stamp-diamond')).toHaveCount(1);
  await expect(page.locator('.district-label-layer .visited-stamp:not(.capitol) .stamp-circle')).toHaveCount(1);
  await expect(page.locator('.district-core.visited')).toHaveCount(2);
  await expect(page).toHaveURL(/atlas=geography/);

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.district-label-layer .visited-stamp')).toHaveCount(2);
  await expect(page.locator('.district-core.visited')).toHaveCount(2);
});

test('an empty passport leaves the map unmarked', async ({ page }) => {
  await page.addInitScript((key) => window.localStorage.setItem(key, JSON.stringify({ visited: [] })), PASSPORT_KEY);
  await page.goto('/');
  await expect(page.locator('.visited-stamp')).toHaveCount(0);
  await expect(page.locator('.legacy-region.visited')).toHaveCount(0);
});

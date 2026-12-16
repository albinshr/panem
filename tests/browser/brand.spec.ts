import { expect, test } from '@playwright/test';
import { SITE_NAME } from '../../src/config/site';

test('the same wordmark identifies the home, a record, and its share card', async ({ page }) => {
  await page.goto('/');
  const wordmark = page.locator('.brand-link span');
  await expect(wordmark).toHaveText(SITE_NAME);
  await expect(wordmark).toHaveCSS('text-transform', 'none');
  expect((await wordmark.boundingBox())!.width).toBeGreaterThan(32);
  await expect(page).toHaveTitle(/Hunger Games.*Panem\.io$/i);
  await page.goto('/games/73/');
  await expect(page).toHaveTitle(/73rd Hunger Games.*Panem\.io$/);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', SITE_NAME);
});

import { expect, test } from '@playwright/test';

test('a tribute without a separate person file is in the People register', async ({ page }) => {
  await page.goto('/people/');
  const panel = page.locator('#archive-panel');
  await panel.getByRole('searchbox', { name: 'Filter people' }).fill('Rue');
  await panel.getByRole('link', { name: /Rue.*District 11.*Games 74/i }).click();
  await expect(page).toHaveURL(/\/tributes\/074-rue\/$/);
  await expect(page.locator('#panel-heading')).toHaveText('Rue');
});

test('year range, mentor links, and revision citations are available from a game file', async ({ page }) => {
  await page.goto('/games/1/');
  const ruler = page.locator('.year-ruler');
  await ruler.getByRole('combobox').selectOption('2');
  await ruler.getByRole('link', { name: /^74: 74th Hunger Games\./ }).click();
  const panel = page.locator('#archive-panel');
  await expect(panel.getByRole('heading', { name: 'The reaping' })).toBeVisible();
  await panel.locator('summary').filter({ hasText: 'Mentors' }).click();
  await expect(panel.locator('a[href="/people/haymitch-abernathy/"]').first()).toBeVisible();
  await expect(panel.locator('a[href*="oldid="]').first()).toBeAttached();
});

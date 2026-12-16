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
  await expect(panel.locator('a[href*="oldid="]').first()).toBeAttached();
});

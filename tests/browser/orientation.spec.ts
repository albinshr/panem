import { expect, test } from '@playwright/test';

const orientation = (page: import('@playwright/test').Page) => page.getByRole('dialog', { name: 'Start with District 12' });

test.use({ storageState: { cookies: [], origins: [] } });

test('first-run orientation dismisses with Escape and stays dismissed', async ({ page }) => {
  await page.goto('/');
  const card = orientation(page);
  await expect(card).toBeVisible();
  await expect(card).toBeInViewport();
  await expect(card.getByText('Tap a district. Drag or zoom the drawing. Pick a year below.')).toBeVisible();
  await expect(card.getByRole('button', { name: 'Show me District 12' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(page.locator('.map-stage')).toBeFocused();

  await page.reload();
  await expect(orientation(page)).toHaveCount(0);
});

test('District 12 action opens the record and suppresses the orientation', async ({ page }) => {
  await page.goto('/');
  const card = orientation(page);
  await card.getByRole('button', { name: 'Show me District 12' }).click();
  await expect(page).toHaveURL(/\/districts\/12\/$/);
  await expect(page.locator('#panel-heading')).toContainText('District 12');

  await page.goto('/');
  await expect(orientation(page)).toHaveCount(0);
});

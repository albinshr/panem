import { expect, test } from '@playwright/test';

test('selecting Games switches the map area and returning to Panem keeps the current file', async ({ page }) => {
  await page.goto('/');
  await page.locator('.ruler-track a[href="/games/74/"]').focus();
  await page.keyboard.press('Enter');
  const atlas = page.locator('main > .arena-map');
  await expect(atlas).toBeVisible();
  await expect(atlas.locator('svg').first()).toBeVisible();
  await expect(page.locator('#panel-heading')).toContainText('74th Hunger Games');
  await atlas.getByRole('button', {name: 'Panem map', exact: true}).click();
  await expect(page.getByRole('region', {name:'Interactive atlas of Panem'})).toBeVisible();
  await expect(page).toHaveURL(/\/games\/74\/$/);
  await page.getByRole('button', {name:'Back to arena'}).click();
  await expect(atlas).toBeVisible();
  await page.locator('.file-turns a[href="/games/75/"]').click();
  await expect(page).toHaveURL(/\/games\/75\/$/);
  await expect(atlas).toContainText(/clock/i);
  await expect(page.locator('main > :first-child')).toHaveClass(/arena-map/);
});

test('Games 13 shows the fan-written island, not a national map implied to be the arena', async ({ page }) => {
  await page.goto('/games/13/');
  const atlas = page.locator('main > .arena-map');
  await expect(atlas).toContainText(/prison island/i);
  await expect(atlas).toContainText(/fan/i);
  await expect(atlas.locator('a[href*="oldid="]').first()).toBeVisible();
  await expect(page.locator('#fan-chronicle .fan-facts')).toContainText('Hadrian Banks');
});

test('the national map is an explicit fallback when no arena setting is known', async ({ page }) => {
  await page.goto('/games/26/');
  await expect(page.getByRole('region',{name:'Interactive atlas of Panem'})).toBeVisible();
  await expect(page.locator('.atlas-context')).toContainText(/no arena layout/i);
  await expect(page.locator('#fan-chronicle .fan-facts')).toContainText('Agnes Merlo');
});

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

test('early Games use the same vector stadium without raster requests or invented landmarks', async ({ page }) => {
  const rasterRequests: string[] = [];
  page.on('request', request => {
    if (/\/arena-scenes\/.*\.(webp|png|jpe?g)(?:\?|$)/.test(request.url())) rasterRequests.push(request.url());
  });
  for (const year of [1, 9]) {
    await page.goto(`/games/${year}/`);
    const atlas = page.locator('main > .arena-map');
    await expect(atlas.getByRole('img', { name: 'Setting illustration: The old Capitol Arena' })).toBeVisible();
    await expect(atlas.locator('.arena-pin, img, image, foreignObject')).toHaveCount(0);
    await expect(atlas.locator('.arena-caveat')).toContainText('No year-specific starting positions');
  }
  expect(rasterRequests).toEqual([]);
});

test('the arena view keeps its artwork, notes and sources inside the atlas area', async ({ page }) => {
  await page.goto('/games/34/');
  const atlas = page.locator('main > .arena-map');
  await expect(atlas.getByRole('img', { name: /^(Setting illustration|Interpretive arena diagram):/ })).toBeVisible();
  await expect(atlas.locator('img, image, foreignObject')).toHaveCount(0);
  const boxes = await atlas.evaluate(element => {
    const box = (selector: string) => {
      const rect = element.querySelector(selector)?.getBoundingClientRect();
      return rect ? { bottom: rect.bottom } : undefined;
    };
    const arena = element.getBoundingClientRect();
    return { arena: { bottom: arena.bottom }, plate: box('.arena-plate'), caption: box('.arena-caption-card'), footer: box('.arena-footer') };
  });
  expect(boxes.footer!.bottom).toBeLessThanOrEqual(boxes.arena.bottom + 1);
  expect(boxes.caption!.bottom).toBeLessThanOrEqual(boxes.plate!.bottom + 1);
});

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
  await expect(atlas.locator('a[href*="fandom.com/wiki/"]').first()).toBeVisible();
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

test('arena view controls keep touch targets large enough and work from the keyboard', async ({ page }) => {
  await page.goto('/games/74/');
  const switcher = page.getByRole('group', { name: 'Map view' });
  const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  for (const button of await switcher.getByRole('button').all()) {
    const bounds = (await button.boundingBox())!;
    expect(bounds.width).toBeGreaterThanOrEqual(touch ? 44 : 24);
    expect(bounds.height).toBeGreaterThanOrEqual(touch ? 44 : 24);
  }
  await switcher.getByRole('button', { name: 'Panem map' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Interactive atlas of Panem' })).toBeVisible();
  await expect(page).toHaveURL(/\/games\/74\/$/);
});

test('reduced motion keeps arena geometry static during navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/games/74/');
  await page.locator('.file-turns a[href="/games/75/"]').click();
  const drawing = page.locator('.arena-plate > svg');
  await expect(page.locator('.arena-map')).toHaveAttribute('data-arena-year', '75');
  await expect(drawing).toHaveAccessibleName('Interpretive arena diagram: The clock arena');
  expect(await drawing.evaluate(element => ({
    animations: element.getAnimations({ subtree: true }).length,
    transform: getComputedStyle(element).transform,
  }))).toEqual({ animations: 0, transform: 'none' });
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

test('the 50th Games diagram pans, zooms, resets, and links landmarks to emphasized markers', async ({ page }) => {
  await page.goto('/games/50/', { waitUntil: 'networkidle' });
  const atlas = page.locator('main > .arena-map');
  const drawing = atlas.locator('.arena-plate > svg');
  await expect(drawing).toHaveAttribute('viewBox', '0 0 600 324');
  await expect(atlas.getByRole('group', { name: 'Arena zoom controls' })).toBeVisible();

  const volcano = atlas.getByRole('button', { name: /Snowcapped volcano/ });
  await expect(volcano).toContainText('What looked like a mountain from the starting ground was an active volcano.');
  await volcano.focus();
  await page.keyboard.press('Enter');
  await expect(volcano).toHaveAttribute('aria-pressed', 'true');
  await expect(atlas.locator('.arena-pin.active')).toHaveCount(1);
  await expect(atlas.locator('.arena-pin.active text')).toHaveText('3');

  await atlas.getByRole('button', { name: 'Zoom in' }).click();
  const zoomedBox = await drawing.getAttribute('viewBox');
  expect(zoomedBox).toBeTruthy();
  expect(Number(zoomedBox!.split(' ')[2])).toBeLessThan(600);

  const box = await drawing.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2 - 90, box!.y + box!.height / 2 - 35, { steps: 5 });
  await page.mouse.up();
  expect(await drawing.getAttribute('viewBox')).not.toBe(zoomedBox);

  await atlas.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(drawing).toHaveAttribute('viewBox', '0 0 600 324');
});

test('setting-only arena plates stay static and make the missing layout explicit', async ({ page }) => {
  await page.goto('/games/49/', { waitUntil: 'networkidle' });
  const atlas = page.locator('main > .arena-map');
  await expect(atlas).toHaveAttribute('data-mode', 'setting');
  await expect(atlas.locator('.arena-plate > svg')).toHaveAttribute('viewBox', '0 0 600 324');
  await expect(atlas.getByRole('group', { name: 'Arena zoom controls' })).toHaveCount(0);
  await expect(atlas.locator('.arena-pin')).toHaveCount(0);
  await expect(atlas.locator('.arena-landmarks')).toHaveCount(0);
  await expect(atlas.locator('.arena-caveat--setting')).toContainText('the shoreline and the location of Wiress’s hiding place are not mapped');
});

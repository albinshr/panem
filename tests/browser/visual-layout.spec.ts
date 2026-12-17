import { expect, test } from '@playwright/test';

for (const [width, height] of [[1440, 1000], [1024, 768], [900, 700], [800, 900], [390, 844], [320, 568]]) {
  test(`atlas and search remain usable at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const map = await page.locator('.map-stage').boundingBox();
    const guide = await page.locator('.atlas-guide > div').boundingBox();
    const search = await page.locator('.archive-search input').boundingBox();
    expect(map!.height).toBeGreaterThanOrEqual(250);
    expect(guide!.width).toBeGreaterThanOrEqual(250);
    expect(search!.width).toBeGreaterThanOrEqual(250);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.locator('.archive-search input').fill('Katniss');
    await expect(page.locator('.search-results')).toBeVisible();
    const results = await page.locator('.search-results').boundingBox();
    expect(results!.y).toBeGreaterThanOrEqual(search!.y + search!.height);
    expect(results!.x).toBeGreaterThanOrEqual(0);
    expect(results!.x + results!.width).toBeLessThanOrEqual(width);
    await page.locator('.archive-search input').fill('');
    await page.locator('.explore-menu > summary').click();
    await expect(page.locator('.explore-sheet')).toBeVisible();
  });
}

for (const width of [320, 390, 900]) {
  test(`arena caption leaves the drawing exposed at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/games/74/');
    const drawing = await page.locator('.arena-illustration').boundingBox();
    const caption = await page.locator('.arena-caption-card').boundingBox();
    expect(drawing!.height).toBeGreaterThanOrEqual(200);
    expect(caption!.y).toBeGreaterThanOrEqual(drawing!.y + drawing!.height);
    await expect(page.locator('.arena-landmarks p').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test('arena scene images decode and book diagrams remain engravings', async ({ page }) => {
  await page.goto('/games/2/');
  const image = page.locator('.arena-scene-image img');
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await page.goto('/games/74/');
  await expect(page.locator('.arena-illustration')).toBeVisible();
  await expect(page.locator('.arena-scene-image')).toHaveCount(0);
});

test('portrait and caption stack without a dead mat in a narrow dossier', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto('/people/katniss-everdeen/');
  const frame = await page.locator('.illustrated-face').boundingBox();
  const image = await page.locator('.illustrated-face > img').boundingBox();
  const caption = await page.locator('.illustrated-face figcaption').boundingBox();
  expect(image!.y - frame!.y).toBeLessThanOrEqual(2);
  expect(caption!.y).toBeGreaterThanOrEqual(image!.y + image!.height);
  expect(caption!.width).toBeGreaterThan(250);
});

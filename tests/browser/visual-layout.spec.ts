import { expect, test } from '@playwright/test';

for (const [width, height] of [[1440, 1000], [1024, 768], [900, 700], [800, 900], [640, 900], [390, 844], [360, 800], [320, 568]]) {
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
    const plate = await page.locator('.arena-plate').boundingBox();
    const footer = await page.locator('.arena-footer').boundingBox();
    expect(footer!.y).toBeGreaterThanOrEqual(plate!.y + plate!.height);
    if (width === 900) await expect(page.locator('.arena-footer')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

for (const [width, height] of [[844, 390], [640, 360], [568, 320]]) {
  test(`landscape leaves room for the atlas and ruler at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.map-stage')).toBeVisible();
    const header = await page.locator('.shell > header').boundingBox();
    const map = await page.locator('.map-stage').boundingBox();
    expect(header!.height).toBeLessThanOrEqual(65);
    expect(map!.height).toBeGreaterThan(150);
    await expect(page.locator('.year-ruler')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test('arena settings and book diagrams remain accessible vector engravings', async ({ page }) => {
  for (const year of [2, 74]) {
    await page.goto(`/games/${year}/`);
    await expect(page.locator('.arena-plate svg[role="img"][aria-label]')).toBeVisible();
    await expect(page.locator('.arena-art-note')).toHaveText('AI interpretation');
    await expect(page.locator('.arena-plate img, .arena-plate image, .arena-plate foreignObject')).toHaveCount(0);
    await expect(page.locator(year === 2 ? '.arena-specimen' : '.arena-illustration')).toBeVisible();
  }
});

test('search and timeline keep their dedicated route panels', async ({ page }) => {
  await page.goto('/search/?q=Katniss');
  await expect(page.locator('#panel-heading')).toHaveText('Search');
  await expect(page.locator('#search-page-query')).toHaveValue('Katniss');
  await expect(page.locator('.search-page a[href="/people/katniss-everdeen/"]')).toBeVisible();
  await page.goto('/timeline/');
  await expect(page.locator('#panel-heading')).toHaveText('Timeline');
  await expect(page.locator('.timeline-register a[href^="/games/"]')).toHaveCount(75);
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

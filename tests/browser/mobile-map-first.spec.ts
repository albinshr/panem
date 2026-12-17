import { expect, test, type Page } from '@playwright/test';

async function layout(page: Page) {
  return page.evaluate(() => {
    const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const panel = document.getElementById('archive-panel')!;
    return {
      first: document.querySelector('main')!.firstElementChild!.className,
      offset: window.scrollY, pageWidth: document.documentElement.scrollWidth,
      mapBottom: rect('.atlas,.arena-map').bottom, canvasHeight: rect('.map-stage,.arena-plate').height,
      fileTop: rect('#archive-panel').top, linkBottom: rect('.read-below').bottom,
      footerTop: rect('.year-ruler').top, overflow: getComputedStyle(panel).overflowY,
    };
  });
}

// Pick an actual painted point, not the center of a district's rectangular bounding box.
async function tapTwelve(page: Page) {
  const district = page.getByRole('button', { name: /^District 12,/ });
  const point = await district.evaluate(path => {
    const b = path.getBoundingClientRect();
    for (let y = Math.ceil(b.top + 2); y < b.bottom; y += 2) {
      for (let x = Math.ceil(b.left + 2); x < b.right; x += 2) {
        if (document.elementFromPoint(x, y) === path) return { x, y };
      }
    }
    throw Error('No exposed District 12 hit target');
  });
  await page.touchscreen.tap(point.x, point.y);
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
  test(`the map stays above the file at ${width}×${height}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Phone layout and touch gestures');
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#archive-panel')).toHaveCount(0);
    await tapTwelve(page);
    await expect(page).toHaveURL(/\/districts\/12\/$/);
    const heading = page.locator('#panel-heading');
    await expect(heading).toBeFocused();
    const box = await layout(page);
    expect(box.first).toBe('atlas');
    expect(box.offset).toBe(0);
    expect(box.pageWidth).toBe(width);
    expect(box.canvasHeight).toBeGreaterThan(150);
    expect(box.fileTop).toBeGreaterThanOrEqual(box.mapBottom);
    expect(box.linkBottom).toBeLessThanOrEqual(box.footerTop);
    expect(box.overflow).toBe('visible');

    const jump = page.getByRole('link', { name: /Read District 12/ });
    await jump.focus();
    await page.keyboard.press('Enter');
    await expect(heading).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect(await heading.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);

    const back = page.getByRole('link', { name: 'Back to map' });
    await expect(back).toBeVisible();
    const headingBox = await heading.boundingBox();
    const backBox = await back.boundingBox();
    expect(backBox!.y + backBox!.height).toBeLessThanOrEqual(headingBox!.y + 1);
    await page.evaluate(() => window.scrollBy(0, 600));
    await expect(back).toBeInViewport();
    expect((await back.boundingBox())!.y).toBeLessThanOrEqual(1);
    await back.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#atlas-main')).toBeFocused();
    await expect(page.locator('.map-stage')).toBeInViewport();
    await expect(back).toBeVisible();

    await jump.focus();
    await page.keyboard.press('Enter');
    await expect(heading).toBeFocused();
    await page.locator('#archive-panel a[href="/people/katniss-everdeen/"]').first().click();
    await expect(heading).toHaveText(/Katniss Everdeen/i);
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    await page.goBack();
    await expect(heading).toHaveText(/District 12/i);
    await expect(page.locator('main > :first-child')).toHaveClass('atlas');
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('#archive-panel')).toHaveCount(0);
  });
}

test('returning to the map preserves edition, view, and selection', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phone layout');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const geography = page.getByRole('button', { name: 'North America', exact: true });
  await geography.click();
  await page.locator('.map-stage').focus();
  await page.keyboard.press('+');
  await page.keyboard.press('ArrowRight');
  const district = page.getByRole('button', { name: /^District 12,/ }).first();
  await district.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/districts\/12\/(?:\?|$)/);
  await page.waitForTimeout(400);
  const settled = await page.locator('.map-content').getAttribute('transform');

  await page.getByRole('link', { name: /Read District 12/ }).click();
  await expect(page.locator('#panel-heading')).toBeFocused();
  await page.getByRole('link', { name: 'Back to map' }).click();
  await expect(page.locator('#atlas-main')).toBeFocused();
  expect(await page.locator('.map-content').getAttribute('transform')).toBe(settled);
  await expect(geography).toHaveAttribute('aria-pressed', 'true');
  await expect(district).toHaveAttribute('aria-pressed', 'true');
});

test('a vertical touch swipe over the open-record map scrolls the document', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Native touch scrolling');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/people/katniss-everdeen/');
  await expect(page.locator('#panel-heading')).toHaveText(/Katniss Everdeen/i);
  const stage = await page.locator('.map-stage').boundingBox();
  const x = stage!.x + stage!.width * .4, y = stage!.y + stage!.height * .72;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let dy = 20; dy <= 120; dy += 20) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - dy }] });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(20);
});

test('plain game links start at the map; a shared fan-account fragment opens at the account', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phone link entry');
  await page.goto('/games/2/');
  await expect(page.locator('#panel-heading')).toHaveText(/2nd Hunger Games/i);
  expect((await layout(page)).offset).toBe(0);
  await page.goto('/games/2/#fan-chronicle');
  const fanHeading = page.locator('#fan-chronicle-title');
  await expect(fanHeading).toBeFocused();
  await expect(fanHeading).toBeInViewport();
});

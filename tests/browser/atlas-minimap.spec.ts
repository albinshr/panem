import { expect, test, type Page } from '@playwright/test';

async function transform(page: Page) {
  const value = await page.locator('.map-content').getAttribute('transform');
  const match = value?.match(/translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/);
  if (!match) throw new Error(`Unexpected map transform: ${value}`);
  return { tx: Number(match[1]), ty: Number(match[2]), scale: Number(match[3]) };
}

async function center(page: Page) {
  const view = await transform(page);
  return { x: (500 - view.tx) / view.scale, y: (372 - view.ty) / view.scale, scale: view.scale };
}

async function expectRectangleMatchesView(page: Page) {
  const view = await transform(page);
  const rect = page.locator('.atlas-minimap .minimap-viewport');
  const [x, y, width, height] = await Promise.all(['x', 'y', 'width', 'height'].map(async (name) => Number(await rect.getAttribute(name))));
  expect(x).toBeCloseTo((0 - view.tx) / view.scale, 3);
  expect(y).toBeCloseTo((0 - view.ty) / view.scale, 3);
  expect(width).toBeCloseTo(1000 / view.scale, 3);
  expect(height).toBeCloseTo(744 / view.scale, 3);
}

const minimap = (page: Page) => page.getByRole('button', { name: /Atlas overview/ });

test('minimap appears only after useful zoom and stays out of phone-sized maps', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(minimap(page)).toBeHidden();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  if ((page.viewportSize()?.width ?? 0) <= 570) {
    await expect(minimap(page)).toBeHidden();
    return;
  }
  await expect(minimap(page)).toBeVisible();
  await expectRectangleMatchesView(page);
  await page.getByRole('button', { name: 'Reset map view', exact: true }).click();
  await expect(minimap(page)).toBeHidden();
});

test('minimap rectangle tracks zoom, pan, resize and edition changes', async ({ page, isMobile }) => {
  test.skip(isMobile === true, 'Phone-sized maps intentionally use pan controls without the overview overlay.');
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect(minimap(page)).toBeVisible();
  await expectRectangleMatchesView(page);

  const beforeZoom = await transform(page);
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect.poll(async () => (await transform(page)).scale).toBeGreaterThan(beforeZoom.scale);
  await expectRectangleMatchesView(page);

  const beforePan = await transform(page);
  await page.locator('.map-stage').focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await transform(page)).tx).not.toBe(beforePan.tx);
  await expectRectangleMatchesView(page);

  await page.setViewportSize({ width: 1100, height: 760 });
  await expectRectangleMatchesView(page);

  await page.getByRole('button', { name: 'North America', exact: true }).click();
  await expect(minimap(page)).toBeHidden();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect(minimap(page)).toBeVisible();
  await expect(page.locator('.atlas-minimap .minimap-core').first()).toBeAttached();
  await expectRectangleMatchesView(page);
});

test('pointer, drag and keyboard users can recenter through the minimap without changing zoom', async ({ page, isMobile }) => {
  test.skip(isMobile === true, 'Phone-sized maps intentionally use pan controls without the overview overlay.');
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect(minimap(page)).toBeVisible();

  const beforeClick = await center(page);
  const box = await minimap(page).boundingBox();
  if (!box) throw new Error('Minimap has no layout box');
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.2);
  const afterClick = await center(page);
  expect(afterClick.scale).toBeCloseTo(beforeClick.scale, 3);
  expect(afterClick.x).toBeLessThan(beforeClick.x);
  expect(afterClick.y).toBeLessThan(beforeClick.y);

  const beforeDrag = await center(page);
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.75, { steps: 3 });
  await page.mouse.up();
  const afterDrag = await center(page);
  expect(afterDrag.scale).toBeCloseTo(beforeDrag.scale, 3);
  expect(afterDrag.x).toBeGreaterThan(beforeDrag.x);
  expect(afterDrag.y).toBeGreaterThan(beforeDrag.y);

  const beforeKeys = await center(page);
  await minimap(page).focus();
  await page.keyboard.press('ArrowRight');
  const afterRight = await center(page);
  expect(afterRight.x).toBeGreaterThan(beforeKeys.x);
  expect(afterRight.scale).toBeCloseTo(beforeKeys.scale, 3);
  await page.keyboard.press('Enter');
  const afterEnter = await center(page);
  expect(afterEnter.x).toBeCloseTo(500, 1);
  expect(afterEnter.y).toBeCloseTo(372, 1);
});

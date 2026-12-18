import { expect, test, type Page } from '@playwright/test';

async function openGeography(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'North America', exact: true }).click();
}

async function mapTransform(page: Page) {
  return page.locator('.map-content').getAttribute('transform');
}

async function pathPoint(page: Page, selector: string, ratio: number) {
  return page.locator(selector).evaluate((element, at) => {
    const path = element as SVGPathElement;
    const point = path.getPointAtLength(path.getTotalLength() * at);
    const matrix = path.getScreenCTM();
    if (!matrix) throw new Error('No screen CTM');
    const screen = new DOMPoint(point.x, point.y).matrixTransform(matrix);
    return { x: screen.x, y: screen.y };
  }, ratio);
}

test('rail, route, production, and point features open one accessible inspector without changing the viewport', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop pointer and keyboard coverage');
  await openGeography(page);
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(28);

  const before = await mapTransform(page);
  const railPoint = await pathPoint(page, '[data-feature-id="rail-d6"]', 0.95);
  await page.mouse.click(railPoint.x, railPoint.y);
  const inspector = page.locator('.feature-inspector');
  await expect(inspector).toContainText('Rail corridor for District 6');
  await expect(inspector).toContainText('Approximate Overland Route and Iowa rail proxy');
  await expect(inspector).toContainText('Related district: District 6');
  expect(await mapTransform(page)).toBe(before);
  await expect(page).not.toHaveURL(/\/districts\//);

  const rail6 = page.getByRole('button', { name: 'Inspect rail corridor for District 6' });
  await rail6.focus();
  await page.keyboard.press('ArrowRight');
  const rail7 = page.locator('[data-feature-id="rail-d7"]');
  await expect(rail7).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(inspector).toContainText('Rail corridor for District 7');
  expect(await mapTransform(page)).toBe(before);

  await page.getByRole('button', { name: 'Close map feature inspector' }).click();
  await expect(inspector).toHaveCount(0);
  await expect(rail7).toBeFocused();

  const production = page.getByRole('button', { name: 'Inspect production zone for District 9' });
  await production.focus();
  await page.keyboard.press('Enter');
  await expect(inspector).toContainText('Production zone for District 9');
  await expect(inspector).toContainText('Schematic northern grain belt');

  const route = page.getByRole('button', { name: 'Inspect District 12 fence' });
  await route.focus();
  await page.keyboard.press('Enter');
  await expect(inspector).toContainText('District 12 fence');
  await expect(inspector).toContainText('canon');
});

test('a wilderness point can be inspected by pointer or touch without opening a district', async ({ page }, testInfo) => {
  await openGeography(page);
  const poi = page.locator('[data-feature-id="arena-boreal-forest"]');
  const box = await poi.boundingBox();
  if (!box) throw new Error('Arena point has no box');
  expect(box.width).toBeGreaterThanOrEqual(24);
  expect(box.height).toBeGreaterThanOrEqual(24);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (testInfo.project.use.hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);

  const inspector = page.locator('.feature-inspector');
  await expect(inspector).toContainText('Possible forest arena');
  await expect(inspector).toContainText('arena');
  await expect(inspector).toContainText('speculative northern forest arena site');
  await expect(page).not.toHaveURL(/\/districts\//);
  await page.keyboard.press('Escape');
  await expect(inspector).toHaveCount(0);
});

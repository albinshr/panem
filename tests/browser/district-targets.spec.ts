import { expect, test, type Page } from '@playwright/test';

async function openGeography(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'North America', exact: true }).click();
}

test('geographic district hit areas meet 24px target size without meaningful overlap', async ({ page, isMobile }) => {
  const sizes = isMobile ? [[320, 568], [390, 844]] : [[1440, 900]];
  for (const [width, height] of sizes) {
    await openGeography(page, width, height);
    const hits = page.locator('.district-label-hit');
    await expect(hits).toHaveCount(14);
    const metrics = await hits.evaluateAll((elements) => {
      const boxes = elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      });
      const overlaps = boxes.flatMap((a, index) => boxes.slice(index + 1).map((b) => {
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        return x > 0 && y > 0 ? (x * y) / Math.min(a.width * a.height, b.width * b.height) : 0;
      }));
      return { boxes, maxOverlap: Math.max(0, ...overlaps) };
    });
    for (const box of metrics.boxes) {
      expect(box.width).toBeGreaterThanOrEqual(23.9);
      expect(box.height).toBeGreaterThanOrEqual(23.9);
    }
    expect(metrics.maxOverlap).toBeLessThan(0.1);

    const visible = await page.locator('.district-label-badge').first().boundingBox();
    const hit = await hits.first().boundingBox();
    expect(visible!.width).toBeLessThan(hit!.width);
    expect(visible!.height).toBeLessThan(hit!.height);
  }
});

test('the padded badge edge activates the correct district without adding tab stops', async ({ page, isMobile }) => {
  await openGeography(page, 390, 844);
  const cores = page.locator('.district-core[role="button"]');
  await expect(cores).toHaveCount(14);
  const tabIndexes = await cores.evaluateAll((elements) => elements.map((element) => element.getAttribute('tabindex')));
  expect(tabIndexes.filter((value) => value === '0')).toHaveLength(1);
  expect(await page.locator('.district-label [tabindex]').count()).toBe(0);
  const names = await cores.evaluateAll((elements) => elements.map((element) => element.getAttribute('aria-label') ?? ''));
  expect(names.every((name) => name.includes('Open district record'))).toBe(true);

  const label = page.locator('.district-label').filter({ hasText: '7' }).first();
  const hitBox = await label.locator('.district-label-hit').boundingBox();
  expect(hitBox).not.toBeNull();
  const x = hitBox!.x + hitBox!.width / 2;
  const y = hitBox!.y + hitBox!.height - 1;
  const hitAtPoint = await page.evaluate(({ pointX, pointY }) => {
    const element = document.elementFromPoint(pointX, pointY);
    return element instanceof SVGElement ? element.getAttribute('class') : '';
  }, { pointX: x, pointY: y });
  expect(hitAtPoint).toContain('district-label-hit');
  if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  await expect(page.locator('#panel-heading')).toHaveText(/District 7/);
});

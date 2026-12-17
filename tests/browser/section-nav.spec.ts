import { expect, test, type Page } from '@playwright/test';

async function gotoApp(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

test('archive sections are one visible action away and expose the active section', async ({ page }) => {
  await gotoApp(page, '/');
  const nav = page.getByRole('navigation', { name: 'Archive sections' });
  await expect(nav.getByRole('link', { name: 'Districts' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Games' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'People' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Reading room' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Theories' })).toHaveAttribute('href', '/theories/');
  await expect(nav.getByRole('link', { name: 'Fan archive' })).toBeVisible();

  await nav.getByRole('link', { name: 'Games' }).click();
  await expect(page).toHaveURL(/\/games\/$/);
  await expect(nav.getByRole('link', { name: 'Games' })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: 'Districts' })).not.toHaveAttribute('aria-current', 'page');

  await nav.getByRole('link', { name: 'People' }).click();
  await expect(page).toHaveURL(/\/people\/$/);
  await expect(nav.getByRole('link', { name: 'People' })).toHaveAttribute('aria-current', 'page');

  await gotoApp(page, '/districts/12/');
  await expect(nav.getByRole('link', { name: 'Districts' })).toHaveAttribute('aria-current', 'page');
  await nav.getByRole('link', { name: 'Games' }).click();
  await expect(page).toHaveURL(/\/games\/$/);
});

test('fan archive navigation follows the fan canon preference', async ({ page }) => {
  await gotoApp(page, '/');
  const nav = page.getByRole('navigation', { name: 'Archive sections' });
  await expect(nav.getByRole('link', { name: 'Fan archive' })).toBeVisible();
  await page.getByRole('switch', { name: 'Show fan-written accounts' }).click();
  await expect(nav.getByRole('link', { name: 'Fan archive' })).toHaveCount(0);
  await page.getByRole('switch', { name: 'Show fan-written accounts' }).click();
  await expect(nav.getByRole('link', { name: 'Fan archive' })).toBeVisible();
});

test('section navigation stays in flow and does not cover the map, ruler, or record', async ({ page }) => {
  for (const size of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    await gotoApp(page, '/games/74/');
    const nav = page.locator('.section-nav');
    await expect(nav).toBeVisible();
    const layout = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
      const intersects = (a?: DOMRect, b?: DOMRect) => Boolean(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
      const navRect = rect('.section-nav');
      return {
        nav: navRect && { left: navRect.left, right: navRect.right },
        overlaps: ['.map-stage', '.year-ruler', '#archive-panel'].some((selector) => intersects(navRect, rect(selector))),
      };
    });
    expect(layout.overlaps).toBe(false);
    expect(layout.nav?.left).toBeGreaterThanOrEqual(0);
    expect(layout.nav?.right).toBeLessThanOrEqual(size.width + 1);
  }
});

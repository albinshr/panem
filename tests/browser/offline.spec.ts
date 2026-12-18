import { expect, test, type Page } from '@playwright/test';

async function waitForCachedPath(page: Page, path: string) {
  await page.waitForFunction(async (expected) => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      if ((await cache.keys()).some((request) => new URL(request.url).pathname === expected)) return true;
    }
    return false;
  }, path, { timeout: 10000 });
}

test('a repeat home and record visit works offline, while analytics stays uncached', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop service worker coverage');
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  await waitForCachedPath(page, '/');

  const onlineRecord = await page.goto('/games/74/', { waitUntil: 'networkidle' });
  expect(onlineRecord?.ok()).toBeTruthy();
  await waitForCachedPath(page, '/games/74/');

  await context.setOffline(true);
  const offlineHome = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(offlineHome?.status()).toBe(200);
  await expect(page.getByRole('region', { name: 'Interactive atlas of Panem' })).toBeVisible();

  const offlineRecord = await page.goto('/games/74/', { waitUntil: 'domcontentloaded' });
  expect(offlineRecord?.status()).toBe(200);
  await expect(page.locator('#panel-heading')).toContainText('74th Hunger Games');
  await expect(page.locator('main > .arena-map')).toBeVisible();

  const cachedApiRequests = await page.evaluate(async () => {
    let count = 0;
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      count += (await cache.keys()).filter((request) => request.url.includes('/api/')).length;
    }
    return count;
  });
  expect(cachedApiRequests).toBe(0);

  const uncached = await page.goto('/districts/13/', { waitUntil: 'domcontentloaded' });
  expect(uncached?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('You are offline');
  await expect(page.getByRole('link', { name: 'Map' })).toHaveAttribute('href', '/');
});

import { expect, test, type Page } from '@playwright/test';

async function transform(page: Page) {
  const value = await page.locator('.map-content').getAttribute('transform');
  const match = value?.match(/translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/);
  if (!match) throw new Error(`Unexpected map transform: ${value}`);
  return { tx: Number(match[1]), ty: Number(match[2]), scale: Number(match[3]) };
}

function params(page: Page) {
  return new URL(page.url()).searchParams;
}

test('copying the atlas URL reproduces edition, layers, scale and pan', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'North America', exact: true }).click();
  const stage = page.locator('.map-stage');
  await stage.focus();
  await page.keyboard.press('+');
  await page.keyboard.press('ArrowRight');
  await page.locator('.atlas-layers summary').click();
  await page.getByRole('checkbox', { name: /rail corridors/i }).uncheck();

  await expect.poll(() => params(page).get('layers')).toBe('production,ruins');
  const shared = page.url();
  expect(params(page).get('atlas')).toBe('geography');
  expect(params(page).get('scale')).toBeTruthy();
  expect(params(page).get('x')).toBeTruthy();
  expect(params(page).get('y')).toBeTruthy();
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).not.toContain('scale=');
  const original = await transform(page);

  await page.reload({ waitUntil: 'networkidle' });
  await expect.poll(async () => (await transform(page)).scale).toBeCloseTo(original.scale, 1);
  const reloaded = await transform(page);
  expect(reloaded.tx).toBeCloseTo(original.tx, 1);
  expect(reloaded.ty).toBeCloseTo(original.ty, 1);
  await expect(page.getByRole('button', { name: 'North America', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.atlas-layers summary').click();
  expect(await page.getByRole('checkbox', { name: /rail corridors/i }).isChecked()).toBe(false);

  const fresh = await browser.newPage();
  await fresh.addInitScript(() => localStorage.setItem('panem-atlas-orientation-v1', 'dismissed'));
  await fresh.goto(shared, { waitUntil: 'networkidle' });
  await expect.poll(async () => (await transform(fresh)).scale).toBeCloseTo(original.scale, 1);
  const copied = await transform(fresh);
  expect(copied.tx).toBeCloseTo(original.tx, 1);
  expect(copied.ty).toBeCloseTo(original.ty, 1);
  await fresh.locator('.atlas-layers summary').click();
  expect(await fresh.getByRole('checkbox', { name: /rail corridors/i }).isChecked()).toBe(false);
  await fresh.close();
});

test('invalid or partial atlas query state falls back to the normal home view', async ({ page }) => {
  for (const suffix of [
    '?atlas=moon&scale=wat&x=1&y=2&layers=unknown',
    '?scale=2&x=1',
  ]) {
    await page.goto(`/${suffix}`);
    await expect(page.locator('.map-stage')).toBeVisible();
    await expect(page.getByRole('button', { name: 'District map', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await transform(page)).scale).toBeCloseTo(0.93, 2);
    const view = await transform(page);
    expect(view.tx).toBeCloseTo(40, 1);
    expect(view.ty).toBeCloseTo(32, 1);
  }

  await page.goto('/?scale=1.256&x=-226.7&y=-87');
  await expect.poll(async () => (await transform(page)).scale).toBeCloseTo(1.256, 2);
  const restored = await transform(page);
  expect(restored.tx).toBeCloseTo(-226.7, 1);
  expect(restored.ty).toBeCloseTo(-87, 1);
});

test('viewport sync replaces the current entry and browser Back restores it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'North America', exact: true }).click();
  const initialEntries = await page.evaluate(() => history.length);
  const stage = page.locator('.map-stage');
  await stage.focus();
  await page.keyboard.press('+');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => params(page).get('scale')).not.toBeNull();
  expect(await page.evaluate(() => history.length)).toBe(initialEntries);
  const sharedView = await transform(page);

  const twelve = page.getByRole('button', { name: /^District 12,/ });
  await twelve.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(url => url.pathname === '/districts/12/');
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).not.toContain('scale=');
  expect(await page.evaluate(() => history.length)).toBe(initialEntries + 1);
  await expect.poll(() => params(page).get('scale')).toBeNull();

  await page.goBack({ waitUntil: 'networkidle' });
  await expect(page).toHaveURL(url => url.pathname === '/');
  await expect.poll(async () => (await transform(page)).scale).toBeCloseTo(sharedView.scale, 1);
  const restored = await transform(page);
  expect(restored.tx).toBeCloseTo(sharedView.tx, 1);
  expect(restored.ty).toBeCloseTo(sharedView.ty, 1);
  await expect(page.getByRole('button', { name: 'North America', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => history.length)).toBe(initialEntries + 1);
});

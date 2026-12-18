import { expect, test, type Page } from '@playwright/test';

async function transform(page: Page) {
  const value = await page.locator('.map-content').getAttribute('transform');
  const match = value?.match(/translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/);
  if (!match) throw new Error(`Unexpected map transform: ${value}`);
  return { tx: Number(match[1]), ty: Number(match[2]), scale: Number(match[3]) };
}

test('keyboard user can pan a zoomed map without a pointer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'North America', exact: true }).click();
  const stage = page.locator('.map-stage');
  await stage.focus();

  const initial = await transform(page);
  await page.keyboard.press('+');
  await expect.poll(async () => (await transform(page)).scale).toBeGreaterThan(initial.scale);

  const zoomed = await transform(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await transform(page)).tx).not.toBe(zoomed.tx);
  const afterRight = await transform(page);
  expect(afterRight.ty).toBeCloseTo(zoomed.ty, 3);

  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await transform(page)).ty).not.toBe(afterRight.ty);
  const afterDown = await transform(page);
  expect(afterDown.tx).toBeCloseTo(afterRight.tx, 3);

  for (let index = 0; index < 28; index += 1) await page.keyboard.press('ArrowRight');
  const beforeClampCheck = await transform(page);
  await page.keyboard.press('ArrowRight');
  const afterClampCheck = await transform(page);
  expect(afterClampCheck.tx).toBeCloseTo(beforeClampCheck.tx, 3);
});

test('visible shortcuts match the preserved district keyboard controls', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'North America', exact: true }).click();
  const disclosure = page.locator('.atlas-shortcuts summary');
  await expect(disclosure).toBeVisible();
  await disclosure.click();
  await expect(page.locator('.shortcut-list')).toContainText('pan when the map is focused');
  await expect(page.locator('.shortcut-list')).toContainText('move between districts or map features when focused');
  await expect(page.locator('.shortcut-list')).toContainText('reset');

  const stage = page.locator('.map-stage');
  await stage.focus();
  for (let index = 0; index < 8; index += 1) {
    if (await page.locator('.district-core[role="button"]:focus').count()) break;
    await page.keyboard.press('Tab');
  }
  const focused = page.locator('.district-core[role="button"]:focus');
  await expect(focused).toHaveCount(1);
  const firstName = await focused.getAttribute('aria-label');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.district-core[role="button"]:focus')).not.toHaveAttribute('aria-label', firstName!);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/districts\/(?:\d+|capitol)\/(?:\?|$)/);
  await expect(page.locator('#panel-heading')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(url => url.pathname === '/');
});

test('map keys do not fire while typing in the search field', async ({ page }) => {
  await page.goto('/');
  const before = await transform(page);
  const search = page.getByLabel('Search the archives');
  await search.click();
  await page.keyboard.type('+');
  await expect(search).toHaveValue('+');
  expect(await transform(page)).toEqual(before);
});

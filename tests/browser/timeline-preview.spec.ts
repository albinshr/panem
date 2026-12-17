import { expect, test } from '@playwright/test';

test('hover and keyboard focus show an archived year preview without layout shift', async ({ page }) => {
  await page.goto('/');
  const track = page.locator('.ruler-track');
  const before = (await track.boundingBox())!;
  const firstYear = page.locator('.ruler-year').first();

  await firstYear.hover();
  await expect(page.locator('.year-preview')).toContainText('1st Hunger Games');

  await firstYear.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowLeft');
  const preview = page.locator('.year-preview');
  await expect(preview).toBeVisible();
  await expect(preview).toContainText('74th Hunger Games');
  await expect(preview).toContainText('Book canon file');
  await expect(preview).toContainText('Fan-written account also available');
  await expect(preview).toContainText('Victors: Katniss Everdeen and Peeta Mellark');
  await expect(preview).toContainText('Arena: Forest, lake and wheat field');
  await expect(preview).toContainText('Enter opens the year');

  const after = (await track.boundingBox())!;
  expect(after.height).toBeCloseTo(before.height, 1);
  const previewBox = (await preview.boundingBox())!;
  const yearBox = (await page.locator('.ruler-year').nth(73).boundingBox())!;
  expect(previewBox.y + previewBox.height).toBeLessThanOrEqual(yearBox.y);
});

test('fan-written and empty years explain what is available', async ({ page }) => {
  await page.goto('/');
  await page.locator('.ruler-year').first().focus();
  await page.keyboard.press('ArrowRight');
  const preview = page.locator('.year-preview');
  await expect(preview).toContainText('2nd Hunger Games');
  await expect(preview).toContainText('No primary record');
  await expect(preview).toContainText('Fan-written account only');
});

test('an empty year says what is missing when fan accounts are off', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('panem:fan-canon', 'off'));
  await page.goto('/');
  await page.locator('.ruler-year').first().focus();
  await page.keyboard.press('ArrowRight');
  const preview = page.locator('.year-preview');
  await expect(preview).toContainText('2nd Hunger Games');
  await expect(preview).toContainText('No primary or fan-written record yet');
  await expect(preview).not.toContainText('Fan-written account only');
});

test('touch and hold shows the preview without opening the year', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch long-press behavior');
  await page.goto('/');
  const firstYear = page.locator('.ruler-year').first();
  const box = (await firstYear.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await page.waitForTimeout(650);
  await expect(page.locator('.year-preview')).toContainText('1st Hunger Games');
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.year-preview')).toBeVisible();

  await firstYear.tap();
  await expect(page).toHaveURL(/\/games\/1\/(?:\?|$)/);
});

import { expect, test, type Page } from '@playwright/test';

const district12 = (page: Page) => page.getByRole('button', { name: /^District 12,/ }).first();
const preview = (page: Page) => page.locator('.district-preview');

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test('hover shows a hoverable district preview that Escape dismisses', async ({ page, isMobile }) => {
  test.skip(isMobile === true, 'Pointer hover is covered on desktop.');
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(preview(page)).toHaveCount(0);

  await district12(page).hover();
  await expect(preview(page)).toBeVisible();
  await expect(preview(page)).toContainText('District 12');
  await expect(preview(page)).toContainText('Coal mining');
  await expect(preview(page)).toContainText('Book canon');
  await expect(preview(page)).toContainText('Appalachia');
  await expect(preview(page)).toContainText('4 victors on file');

  await preview(page).getByRole('button', { name: 'Open record' }).hover();
  await expect(preview(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(preview(page)).toHaveCount(0);

  await page.getByRole('button', { name: 'North America', exact: true }).click();
  await district12(page).focus();
  await expect(preview(page)).toBeVisible();
  await expect(preview(page)).toContainText('Coal mining');
});

test('keyboard focus shows the same preview and keeps focus usable inside it', async ({ page, isMobile }) => {
  test.skip(isMobile === true, 'Keyboard preview behavior is covered on desktop.');
  await page.goto('/', { waitUntil: 'networkidle' });
  await district12(page).focus();
  await expect(preview(page)).toBeVisible();
  await expect(preview(page)).toContainText('Coal mining');

  const open = preview(page).getByRole('button', { name: 'Open record' });
  await page.keyboard.press('Tab');
  await expect(open).toBeFocused();
  await expect(preview(page)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(preview(page)).toHaveCount(0);
  await expect(district12(page)).toBeFocused();

  await page.getByPlaceholder('Search the archive…').focus();
  await district12(page).focus();
  await expect(preview(page)).toBeVisible();
  await preview(page).getByRole('button', { name: 'Open record' }).click();
  await expect(page).toHaveURL(/\/districts\/12\/?$/);
  await expect(preview(page)).toHaveCount(0);
});

test('touch hold previews without navigating and explicit action opens the record', async ({ page, isMobile }) => {
  test.skip(isMobile !== true, 'Touch-sized behavior is covered in the mobile project.');
  await page.goto('/', { waitUntil: 'networkidle' });
  const target = district12(page);
  const box = await target.boundingBox();
  if (!box) throw new Error('District 12 has no layout box');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const before = page.url();

  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(700);
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(220);

  await expect(preview(page)).toBeVisible();
  await expect(preview(page)).toContainText('District 12');
  expect(page.url()).toBe(before);

  const previewBox = await preview(page).boundingBox();
  const modesBox = await page.locator('.atlas-modes').boundingBox();
  if (!previewBox || !modesBox) throw new Error('Preview or mode switch has no layout box');
  expect(overlaps(previewBox, modesBox)).toBe(false);

  await preview(page).getByRole('button', { name: 'Open record' }).tap();
  await expect(page).toHaveURL(/\/districts\/12\/?$/);
});

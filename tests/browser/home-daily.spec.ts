import { expect, test, type Page } from '@playwright/test';

async function gotoHome(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
}

const engagement = (page: Page) => page.locator('.home-engagement');
const normalize = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

test('the atlas home answers the daily question once, persists it, and matches the reading room', async ({ page }) => {
  await gotoHome(page);
  const homeCard = engagement(page);
  await expect(homeCard).toBeVisible();
  await expect(homeCard.locator('.answer-button')).toHaveCount(4);
  await expect(homeCard.locator('h2')).not.toContainText('Preparing today’s question');
  await homeCard.getByRole('button', { name: 'Show question' }).click();
  await expect(homeCard.locator('.answer-button').first()).toBeEnabled();

  await homeCard.locator('.answer-button').first().click();
  await expect(homeCard.locator('.daily-result')).toBeVisible();
  await expect(homeCard.locator('.daily-result')).toContainText(/Correct\.|Not quite\./);
  await expect(homeCard.locator('.answer-button')).toHaveCount(4);
  await expect(homeCard.locator('.answer-button').first()).toBeDisabled();

  const resultText = normalize(await homeCard.locator('.daily-result').textContent());
  const recordHref = await homeCard.locator('.daily-result a').first().getAttribute('href');
  expect(recordHref).toBeTruthy();

  await page.reload({ waitUntil: 'networkidle' });
  await expect(homeCard.locator('.daily-result')).toBeVisible();
  expect(normalize(await homeCard.locator('.daily-result').textContent())).toBe(resultText);
  await expect(homeCard.locator('.answer-button').first()).toBeDisabled();

  await page.goto('/reading-room/', { waitUntil: 'networkidle' });
  const roomCard = page.locator('#archive-panel .daily-card');
  await expect(roomCard.locator('.daily-result')).toBeVisible();
  expect(normalize(await roomCard.locator('.daily-result').textContent())).toBe(resultText);
  await expect(roomCard.locator('.daily-result a').first()).toHaveAttribute('href', recordHref!);
  await expect(roomCard.locator('.answer-button').first()).toBeDisabled();
});

test('the home engagement card keeps its collapsed or expanded choice locally', async ({ page }) => {
  await gotoHome(page);
  const homeCard = engagement(page);
  await expect(homeCard.locator('.daily-card')).toBeHidden();
  await expect(homeCard).toContainText('Daily reaping');

  await homeCard.getByRole('button', { name: 'Show question' }).click();
  await expect(homeCard.locator('.daily-card')).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(homeCard.locator('.daily-card')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('panem-home-reaping-collapsed-v1'))).toBe('0');

  await homeCard.getByRole('button', { name: 'Hide question' }).click();
  await expect(homeCard.locator('.daily-card')).toBeHidden();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(homeCard.locator('.daily-card')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('panem-home-reaping-collapsed-v1'))).toBe('1');
});

test('the home engagement card stays below the map and controls on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await gotoHome(page);

  await engagement(page).getByRole('button', { name: 'Show question' }).click();
  const cardBox = await page.locator('.home-engagement-detail').boundingBox();
  const stageBox = await page.locator('.map-stage').boundingBox();
  const controlsBox = await page.locator('.atlas-controls').boundingBox();
  const modeBox = await page.locator('.atlas-modes').boundingBox();
  expect(cardBox).not.toBeNull();
  expect(stageBox).not.toBeNull();
  expect(controlsBox).not.toBeNull();
  expect(modeBox).not.toBeNull();

  const overlaps = (a: NonNullable<typeof cardBox>, b: NonNullable<typeof stageBox>) => (
    a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
  );
  expect(overlaps(cardBox!, stageBox!)).toBe(false);
  expect(overlaps(cardBox!, controlsBox!)).toBe(false);
  expect(overlaps(cardBox!, modeBox!)).toBe(false);
  expect(cardBox!.y).toBeGreaterThanOrEqual(controlsBox!.y + controlsBox!.height - 1);
});

test('short landscape phones reach the same question in one action', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await gotoHome(page);
  await engagement(page).getByRole('button', { name: 'Open question' }).click();
  await expect(page).toHaveURL(/\/reading-room\/$/);
  await expect(page.locator('#archive-panel .daily-card')).toBeVisible();
  await expect(page.locator('#archive-panel .answer-button').first()).toBeEnabled();
});

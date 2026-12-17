import { expect, test } from '@playwright/test';

test('the reading room leads with the daily question and shows segmented passport progress', async ({ page }) => {
  await page.goto('/reading-room/');
  const panel = page.locator('#archive-panel');
  await expect(panel.locator('h1')).toHaveText('Reading room');
  await expect(panel.locator('.daily-card')).toBeVisible();
  await expect(panel.locator('.daily-card')).toContainText('Daily reaping');

  const dailyBox = await panel.locator('.daily-card').boundingBox();
  const featureBox = await panel.locator('.district-plate').boundingBox();
  expect(dailyBox).not.toBeNull();
  expect(featureBox).not.toBeNull();
  expect(dailyBox!.y).toBeLessThan(featureBox!.y);

  await expect(panel.locator('.passport-card')).toContainText(/0 of \d+ archive records opened/);
  await expect(panel.locator('.passport-card')).toContainText(/0 of \d+ fan tribute records opened/);
  await expect(panel.locator('.passport-card')).toContainText('Opened records add sponsor credits');
  await expect(panel.locator('.passport-card a[href="/arena/"]')).toHaveText('daily arena');
});

test('answering the daily question reveals the archive record link', async ({ page }) => {
  await page.goto('/reading-room/');
  const panel = page.locator('#archive-panel');
  await panel.locator('.answer-button').first().click();
  await expect(panel.locator('.daily-result')).toBeVisible();
  await expect(panel.locator('.daily-result')).toContainText('Open the record:');
  await expect(panel.locator('.daily-result a[href="/reaping/"]')).toHaveText('Open Reaping Sixteen');

  await page.reload();
  await expect(panel.locator('.daily-result')).toBeVisible();
  await expect(panel.locator('.answer-button').first()).toBeDisabled();
});

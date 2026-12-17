import { expect, test, type Page } from '@playwright/test';

async function gotoApp(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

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

test('recent records preserve order, collapse duplicates, survive reload, and clear without passport progress', async ({ page }) => {
  await gotoApp(page, '/games/74/');
  await gotoApp(page, '/districts/12/');
  await gotoApp(page, '/games/75/');
  await gotoApp(page, '/games/74/');
  await gotoApp(page, '/reading-room/');

  const recent = page.locator('.recent-card');
  await expect(recent).toBeVisible();
  const hrefs = async () => recent.locator('.thread-chip').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  expect((await hrefs()).slice(0, 3)).toEqual(['/games/74/', '/games/75/', '/districts/12/']);
  expect((await hrefs()).filter((href) => href === '/games/74/')).toHaveLength(1);

  const passport = page.locator('section[aria-labelledby="passport-heading"]');
  await expect(passport.locator('.next-thread-label')).toHaveText('Continue this thread');
  await expect(passport.locator('.thread-chip').first()).toHaveAttribute('href', '/people/katniss-everdeen/');

  await page.reload();
  await page.waitForLoadState('networkidle');
  expect((await hrefs()).slice(0, 3)).toEqual(['/games/74/', '/games/75/', '/districts/12/']);
  await expect(passport).toContainText(/3 of \d+ archive records opened/);

  await recent.locator('.clear-history').click();
  await expect(page.locator('.recent-card')).toHaveCount(0);
  await expect(passport).toContainText(/3 of \d+ archive records opened/);
});

test('opening a person-linked tribute adds its canonical person record to recent history', async ({ page }) => {
  await gotoApp(page, '/tributes/074-katniss-everdeen/');
  await gotoApp(page, '/reading-room/');
  await expect(page.locator('.recent-card a[href="/people/katniss-everdeen/"]')).toHaveCount(1);
});

test('fan-canon preference hides fan recent records without deleting their history', async ({ page }) => {
  await gotoApp(page, '/tributes/fan-g001-d01-1/');
  await gotoApp(page, '/games/74/');
  await gotoApp(page, '/reading-room/');

  const recent = page.locator('.recent-card');
  await expect(recent.locator('a[href="/tributes/fan-g001-d01-1/"]')).toHaveCount(1);
  await expect(recent.locator('a[href="/games/74/"]')).toHaveCount(1);

  await page.evaluate(() => window.localStorage.setItem('panem:fan-canon', 'off'));
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(recent.locator('a[href="/tributes/fan-g001-d01-1/"]')).toHaveCount(0);
  await expect(recent.locator('a[href="/games/74/"]')).toHaveCount(1);
  const stored = await page.evaluate(() => window.localStorage.getItem('panem-reading-history-v1') ?? '');
  expect(stored).toContain('fan-tribute:fan-g001-d01-1');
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

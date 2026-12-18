import { expect, test } from '@playwright/test';

test('the 13th Games prints its full fan canon without JavaScript or opening anything', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await ctx.newPage();
    await page.goto('/games/13/');
    const fan = page.locator('#fan-chronicle');
    await expect(fan).toContainText(/fan canon/i);
    await expect(fan.locator('.fan-facts')).toContainText('Hadrian Banks');
    await expect(fan.locator('.fan-facts')).toContainText('Prison Island');
    await expect(fan.locator('.fan-story')).toBeVisible();
    await expect(fan.locator('.file-tribute')).toHaveCount(24);
    await expect(fan.locator('details:not([open])')).toHaveCount(0);
    await expect(fan.locator('.fan-credit a').first()).toHaveAttribute('href', 'https://the-hunger-games-archives.fandom.com/wiki/13th_Hunger_Games');
  } finally { await ctx.close(); }
});

test('a fan outcome is visible but never inserted into book facts', async ({ page }) => {
  await page.goto('/games/1/');
  const panel = page.locator('#archive-panel');
  const fan = panel.locator('#fan-chronicle');
  await expect(panel.locator('.file-stamp')).toContainText('Book canon');
  await expect(fan.locator('.fan-facts')).toContainText('Semel Hunt');
  await expect(panel.locator('.file-facts:not(.fan-facts)')).not.toContainText('Semel Hunt');
  await expect(fan.locator('.fan-facts').getByRole('link', { name: 'Semel Hunt' })).toHaveAttribute('href', '/tributes/fan-g001-d02-1/');
  const onyx = fan.locator('.file-tribute').filter({ hasText: 'Onyx Belcourt' });
  await expect(onyx).toHaveAttribute('href', '/tributes/fan-g001-d01-1/');
});

test('a direct fan link and a subsequent year show the right history without toggles', async ({ page }) => {
  await page.goto('/games/2/#fan-chronicle');
  const fan = page.locator('#fan-chronicle');
  await expect(fan.locator('.fan-facts')).toContainText('Ficus Acciai');
  await page.getByRole('link', { name: 'Games 3 ›' }).click();
  await expect(fan.locator('.fan-facts')).toContainText('Silvra de Laurier');
  await expect(fan).not.toContainText('Ficus Acciai');
});

test('after a failed fan data request on soft navigation the reader can retry', async ({ page }) => {
  let attempts = 0;
  await page.goto('/games/2/');
  await page.route(/(?:assets\/001-[^/]+\.json|fan-chronicle\/001\.json)(?:\?|$)/, async route => {
    if (++attempts === 1) await route.abort(); else await route.continue();
  });
  await page.locator('.file-turns a[href="/games/1/"]').click();
  const fan = page.locator('#fan-chronicle');
  await fan.getByRole('button', { name: /try again|retry/i }).click();
  await expect(fan.locator('.fan-facts')).toContainText('Semel Hunt');
  expect(attempts).toBe(2);
});

test('a victor-list-only account prints the known facts without inventing a roster', async ({ page }) => {
  await page.goto('/games/26/');
  const fan = page.locator('#fan-chronicle');
  await expect(fan.locator('.fan-facts')).toContainText('Agnes Merlo');
  await expect(fan.locator('.fan-facts')).toContainText('18');
  await expect(fan.getByRole('table')).toHaveCount(0);
  await expect(fan.locator('.fan-credit a').first()).toHaveAttribute('href', 'https://the-hunger-games-archives.fandom.com/wiki/List_of_Victors');
});

test('a fan account still shares a version-specific direct link', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: {
    writeText: async (url: string) => { document.documentElement.dataset.fanShare = url; },
  } }));
  await page.goto('/games/1/');
  await page.getByRole('button', { name: 'Copy fan account link' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-fan-share', `${page.url()}#fan-chronicle`);
});

test('a fan victor opens the standard tribute dossier', async ({ page }) => {
  await page.goto('/games/15/');
  await page.locator('.fan-facts').getByRole('link', { name: 'Tilley Cutler' }).click();
  await expect(page).toHaveURL(/\/tributes\/fan-g015-d09-2\/$/);
  const panel = page.locator('#archive-panel');
  await expect(panel.locator('h1')).toHaveText('Tilley Cutler');
  await expect(panel).toContainText('Victor record');
  await expect(panel).toContainText('Fan canon');
  await expect(panel).toContainText('District 9');
  await expect(panel.locator('.dossier-ledger')).toBeVisible();
});

test('a fan victor without a roster row still opens the standard dossier', async ({ page }) => {
  await page.goto('/games/4/');
  await page.locator('.fan-facts').getByRole('link', { name: 'Caspian Shimizu' }).click();
  await expect(page).toHaveURL(/\/tributes\/fan-game-004-victor-1\/$/);
  const panel = page.locator('#archive-panel');
  await expect(panel.locator('h1')).toHaveText('Caspian Shimizu');
  await expect(panel).toContainText('Victor record');
  await expect(panel).toContainText('Fan canon');
  await expect(panel).toContainText('District unknown');
  await expect(panel.locator('.dossier-score')).toContainText('1st');
});

test('fan search opens a rosterless victor card', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: /search/i }).fill('Caspian Shimizu');
  const result = page.getByRole('option', { name: /Caspian Shimizu/ });
  await expect(result).toBeVisible();
  await expect(result).toHaveAttribute('href', '/tributes/fan-game-004-victor-1/');
  await result.click();
  await expect(page).toHaveURL(/\/tributes\/fan-game-004-victor-1\/$/);
  await expect(page.locator('#archive-panel h1')).toHaveText('Caspian Shimizu');
});

test('a sparse fan tribute card keeps the standard empty fields', async ({ page }) => {
  await page.goto('/tributes/fan-g010-d01-1/');
  const panel = page.locator('#archive-panel');
  await expect(panel.locator('h1')).toHaveText('Facet Torok');
  await expect(panel).toContainText('Tribute record');
  await expect(panel).toContainText('Fan canon');
  const score = panel.locator('.dossier-score');
  await expect(score.locator('div').filter({ hasText: 'Placement' })).toContainText('Not recorded');
  await expect(score.locator('div').filter({ hasText: 'Fate' })).toContainText('Not recorded');
  await expect(score.locator('div').filter({ hasText: 'Recorded kills' })).toContainText('Not recorded');
  await expect(panel.locator('.dossier-ledger')).toBeVisible();
  await expect(panel.locator('.character-face img')).toHaveAttribute('src', '/images/faces/fan/10/fan-g010-d01-1.svg');
});

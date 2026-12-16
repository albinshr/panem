import { expect, test } from '@playwright/test';

const toggle = 'summary:has-text("Read the fan account")';

test('fan outcome and roster stay apart from the book record', async ({ page }) => {
  await page.goto('/games/1/');
  const panel = page.locator('#archive-panel');
  const fan = panel.getByRole('region', { name: 'Fan account' });
  await expect(panel.locator('.file-stamp')).toContainText('Book canon');
  await expect(panel.locator('.file-facts')).toContainText('Not identified');
  await expect(fan.getByText(/separate from the books and films/)).toBeVisible();
  await expect(page.getByText('Semel Hunt', { exact: true })).toHaveCount(0);
  await fan.locator(toggle).focus();
  await page.keyboard.press('Enter');
  await expect(fan.locator('.fan-facts')).toContainText('Semel Hunt');
  await expect(fan.locator('.fan-story')).toHaveText(/\S/);
  await expect(panel.locator('.file-facts')).not.toContainText('Semel Hunt');
  await expect(fan.locator('.fan-credit a').first()).toHaveAttribute('href', /the-hunger-games-archives\.fandom\.com\/wiki\/1st_Hunger_Games\?oldid=\d+$/);
  await fan.locator('summary').filter({ hasText: 'Fan roster' }).click();
  const onyx = fan.getByRole('rowheader').filter({ hasText: 'Onyx Belcourt' });
  await expect(onyx.getByRole('link')).toHaveAttribute('href', '/images/faces/fan/1/fan-g001-d01-1.svg');
  await fan.locator(toggle).click();
  await expect(fan.getByText('Semel Hunt', { exact: true }).first()).toBeHidden();
});

test('fan deep link opens on a year with no book or adaptation file', async ({ page }) => {
  await page.goto('/games/2/#fan-chronicle');
  const fan = page.getByRole('region', { name: 'Fan account' });
  await expect(fan.locator('.fan-facts')).toContainText('Ficus Acciai');
  await expect(fan.locator(toggle)).toBeFocused();
  await expect(page.locator('#archive-panel .file-copy')).toContainText('no book or adaptation file');
  await page.getByRole('link', { name: 'Games 3 ›' }).click();
  await expect(fan.locator('.fan-account')).toHaveJSProperty('open', false);
  await expect(fan).not.toContainText('Ficus Acciai');
  await page.evaluate(() => { location.hash = 'fan-chronicle'; });
  await expect(fan.locator('.fan-facts')).toContainText('Silvra de Laurier');
});

test('only fetches a fan edition on demand and recovers from a failed request', async ({ page }) => {
  let attempts = 0;
  await page.route(/(?:assets\/001-[^/]+\.js|fan-chronicle\/001\.json)(?:\?|$)/, async route => {
    if (++attempts === 1) await route.abort(); else await route.continue();
  });
  await page.goto('/games/1/');
  const fan = page.getByRole('region', { name: 'Fan account' });
  await expect(fan.locator(toggle)).toBeVisible();
  expect(attempts).toBe(0);
  await fan.locator(toggle).click();
  await fan.getByRole('button', { name: 'Try again' }).click();
  await expect(fan.locator('.fan-facts')).toContainText('Semel Hunt');
  expect(attempts).toBe(2);
});

test('an index-only account does not promise a tribute roster', async ({ page }) => {
  await page.goto('/games/26/#fan-chronicle');
  const fan = page.getByRole('region', { name: 'Fan account' });
  await expect(fan).toContainText('Only the wiki’s victor list is on file');
  await expect(fan.locator('summary').filter({ hasText: 'Fan roster' })).toHaveCount(0);
  await expect(fan.locator('.fan-credit a').first()).toHaveAttribute('href', /List_of_Victors\?oldid=\d+$/);
});

test('a fan account shares a labeled deep link, not the book landing view', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: {
    writeText: async (url: string) => { document.documentElement.dataset.fanShare = url; },
  } }));
  await page.goto('/games/1/');
  await page.locator('#fan-chronicle > details > summary').click();
  await page.getByRole('button', { name: 'Copy fan account link' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-fan-share', `${page.url()}#fan-chronicle`);
});

import { expect, test, type Locator } from '@playwright/test';

async function expectLastChild(parent: Locator, selector: string) {
  await expect(parent.locator(selector)).toBeVisible();
  expect(await parent.evaluate((element, childSelector) => {
    const child = element.querySelector(childSelector);
    return child?.parentElement === element && element.lastElementChild === child;
  }, selector)).toBe(true);
}

test('canonical and fan record panels end with their sources', async ({ page }) => {
  for (const path of ['/tributes/010-jessup-diggs/', '/districts/12/', '/games/10/', '/tributes/fan-g015-d09-2/']) {
    await page.goto(path);
    await expectLastChild(page.locator('#archive-panel'), '.dossier-sources');
    if (path.includes('fan-')) await expect(page.locator('.dossier-sources')).toContainText('The Hunger Games Archives Wiki contributors');
  }
});

test('standalone theory and fan readers end with their sources', async ({ page }) => {
  await page.goto('/theories/foxface-nightlock/');
  await expectLastChild(page.locator('article.game-dossier'), '.dossier-sources');

  await page.goto('/field-notes/15/');
  await expectLastChild(page.locator('article.game-dossier'), '.fan-credit');
});

test('a fan-led Games page ends with the fan source', async ({ page }) => {
  await page.goto('/games/15/');
  await expectLastChild(page.locator('#fan-chronicle'), '.fan-credit');
  expect(await page.locator('#archive-panel').evaluate(element => element.lastElementChild?.id)).toBe('fan-chronicle');
});

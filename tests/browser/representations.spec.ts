import { expect, test } from '@playwright/test';

test('a character’s portrait and documented story object are distinct', async ({ page, request }) => {
  await page.goto('/people/katniss-everdeen/');
  const panel = page.locator('#archive-panel');
  await expect(panel.locator('.character-face')).toHaveAttribute('data-face-kind', 'illustration');
  await expect(panel.locator('.secondary-art')).toHaveJSProperty('open', false);
  await panel.locator('.secondary-art summary').click();
  const illustration = panel.locator('figure[data-art-key="person:katniss-everdeen"]');
  await expect(illustration).toHaveAttribute('data-art-kind', 'illustration');
  await expect(illustration).toContainText(/mockingjay pin/i);
  await expect(illustration.locator('a[href*="fandom.com/wiki/"]')).toHaveCount(1);
  await expect(illustration.locator('a[href*="oldid="]')).toHaveCount(0);
  const saved = illustration.locator('a[href$="/person/katniss-everdeen.svg"]');
  const image = await request.get((await saved.getAttribute('href'))!);
  expect(image.ok()).toBe(true);
  expect(image.headers()['content-type']).toContain('image/svg+xml');
  expect(await image.text()).toContain('<svg');
  await expect(panel.locator('.character-face img')).toHaveAttribute('src', '/images/faces/person/katniss-everdeen.svg');
});

test('an unnamed tribute gets an imagined portrait and no secondary art', async ({ page }) => {
  await page.goto('/tributes/051-d12-female/');
  const hero = page.locator('#archive-panel .character-face');
  await expect(hero).toHaveAttribute('data-face-kind', 'illustration');
  await expect(hero).toContainText('AI interpretation');
  await expect(hero.locator('img')).toHaveAttribute('src', '/images/faces/tribute/051-d12-female.svg');
  await expect(page.locator('#archive-panel .secondary-art')).toHaveCount(0);
  await expect(page.locator('#archive-panel figure[data-art-key="tribute:051-d12-female"]')).toHaveCount(0);
});

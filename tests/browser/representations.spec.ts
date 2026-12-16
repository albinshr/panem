import { expect, test } from '@playwright/test';

test('a character’s sourced illustration and film casting photo say different things', async ({ page, request }) => {
  await page.goto('/people/katniss-everdeen/');
  const panel = page.locator('#archive-panel');
  const illustration = panel.locator('figure[data-art-key="person:katniss-everdeen"]');
  await expect(illustration).toHaveAttribute('data-art-kind', 'illustration');
  await expect(illustration).toContainText(/mockingjay pin/i);
  await expect(illustration.locator('a[href*="oldid="]')).toHaveCount(1);
  const saved = illustration.locator('a[href$="/person/katniss-everdeen.svg"]');
  const image = await request.get((await saved.getAttribute('href'))!);
  expect(image.ok()).toBe(true);
  expect(image.headers()['content-type']).toContain('image/svg+xml');
  expect(await image.text()).toContain('<svg');
  const photo = panel.locator('figure').filter({has: page.locator('img[src*="cast-references/"]')});
  await expect(photo).toContainText('Jennifer Lawrence');
  await expect(photo.locator('a[href*="creativecommons.org/licenses/"]')).toHaveCount(1);
  expect(await photo.locator('img').evaluate(async (node: HTMLImageElement) => { await node.decode(); return node.naturalWidth > 0; })).toBe(true);
});

test('an unnamed tribute gets its own mark without inheriting a cast photo', async ({ page }) => {
  await page.goto('/tributes/051-d12-female/');
  const art = page.locator('#archive-panel figure[data-art-key="tribute:051-d12-female"]');
  await expect(art).toHaveAttribute('data-art-kind', 'archive-mark');
  await expect(page.locator('#archive-panel img[src*="cast-references/"]')).toHaveCount(0);
  await expect(art.locator('a[href$="/tribute/051-d12-female.svg"]')).toHaveCount(1);
});

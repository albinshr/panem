import { expect, test } from '@playwright/test';

const canonical = 'link[rel="canonical"]';

test('soft navigation and Back restore exactly the metadata from a direct visit', async ({ page, request }) => {
  let sidecars = 0;
  page.on('request', req => { if (new URL(req.url()).pathname.startsWith('/_meta/')) sidecars++; });
  await page.goto('/games/74/');
  const initial = await page.locator('#route-jsonld').textContent();
  expect(sidecars).toBe(0);
  await page.locator('#archive-panel a[href="/people/katniss-everdeen/"]').first().click();
  const expected = await (await request.get('/_meta/people/katniss-everdeen.json')).json();
  await expect.poll(() => page.locator('#route-jsonld').textContent()).not.toBe(initial);
  expect(await page.evaluate(html => {
    const reference = new DOMParser().parseFromString(html, 'text/html');
    return Array.from(document.head.querySelectorAll('[data-route-head]'), el => el.outerHTML).join('') ===
      Array.from(reference.head.querySelectorAll('[data-route-head]'), el => el.outerHTML).join('');
  }, expected.head)).toBe(true);
  await expect(page.locator(canonical)).toHaveCount(1);
  await page.goBack();
  await expect.poll(() => page.locator('#route-jsonld').textContent()).toBe(initial);
  await expect(page.locator(canonical)).toHaveAttribute('href', /\/games\/74\/$/);
});

test('without JavaScript a fan history has a distinct URL, source, and a route back', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const p = await context.newPage();
    await p.goto('/field-notes/');
    await p.locator('a[href="/field-notes/1/"]').first().click();
    await expect(p.locator('h1')).toContainText(/1st|first/i);
    await expect(p.locator('main')).toContainText('Semel Hunt');
    await expect(p.locator(canonical)).toHaveAttribute('href', /\/field-notes\/1\/$/);
    expect(await p.locator('a[href*="the-hunger-games-archives.fandom.com/wiki/"]').count()).toBeGreaterThan(0);
    expect(await p.locator('a[href*="oldid="]').count()).toBe(0);
    await expect(p.locator('script[type="module"]')).toHaveCount(0);
  } finally { await context.close(); }
});

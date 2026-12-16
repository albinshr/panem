import { test as base, expect, type Locator, type Page, type TestInfo } from '@playwright/test';

const test = base.extend<{ runtimeChecks: void }>({
  runtimeChecks: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(`${page.url()}: ${error.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error' || /hydrat(?:ion|ing|ed) (?:error|fail|mismatch)/i.test(msg.text())) errors.push(msg.text());
    });
    // Static preview has no Pages Function. Opt out of metrics, just as a DNT visitor would.
    await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { value: '1' }));
    await use();
    expect(errors, 'No client exceptions, hydration errors or console errors').toEqual([]);
  }, { auto: true }],
});

const panel = (page: Page) => page.locator('#archive-panel');
const heading = (page: Page) => panel(page).getByRole('heading', { level: 2 }).first();
const menu = (page: Page) => page.locator('details.explore-menu');
const explore = (page: Page) => menu(page).locator('summary').filter({ hasText: /^Explore$/i });
const timeline = (page: Page) => page.getByRole('group', { name: /Hunger Games timeline/i });

async function openExplore(page: Page) {
  if (await menu(page).getAttribute('open') === null) await explore(page).click();
  await expect(menu(page)).toHaveJSProperty('open', true);
}

// Check only controls that compete for space, not the popup and the map it deliberately overlays.
async function separate(controls: Record<string, Locator>) {
  const boxes = await Promise.all(Object.entries(controls).map(async ([name, el]) => {
    await expect(el, name).toBeVisible();
    const box = await el.boundingBox();
    if (!box) throw new Error(`${name} has no layout box`);
    return { name, ...box };
  }));
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
    const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    expect(Math.min(width, height), `${a.name} overlaps ${b.name} (${width.toFixed(1)} × ${height.toFixed(1)} px)`).toBeLessThanOrEqual(1);
  }
}

async function fitsViewport(page: Page) {
  const { viewport, layout, content } = await page.evaluate(() => ({
    viewport: window.innerWidth, layout: document.documentElement.clientWidth, content: document.documentElement.scrollWidth,
  }));
  const width = page.viewportSize()!.width;
  expect(viewport, 'Mobile viewport must not be widened to fit clipped controls').toBeLessThanOrEqual(width + 1);
  expect(content, 'No document-wide horizontal scrolling').toBeLessThanOrEqual(layout + 1);
}

async function capture(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath(`${name}.png`), animations: 'disabled' });
}

test('open all three indexes, follow record links, and go back', async ({ page }, info) => {
  await page.goto('/');
  await expect(panel(page), 'No home dossier: the landing view is the atlas').toHaveCount(0);
  await expect(menu(page)).toHaveJSProperty('open', false);
  const search = page.getByRole('combobox', { name: /search/i });
  const map = page.locator('svg.panem-svg');
  await separate({ search, explore: explore(page), map, timeline: timeline(page) });
  await expect(timeline(page)).toBeInViewport();
  await fitsViewport(page);
  await capture(page, info, 'atlas-home');
  for (const [index, id, record] of [
    ['Districts', '12', /District 12/i], ['Games', '74', /74th/i], ['People', 'mags-flanagan', /Mags Flanagan/i],
  ] as const) {
    const path = `/${index.toLowerCase()}/`;
    await openExplore(page);
    const entry = (name: string) => menu(page).getByRole('link', { name, exact: true });
    if (index === 'Districts') {
      const options = { districts: entry('Districts'), games: entry('Games'), people: entry('People'),
        notes: entry('Fan archive'), readingRoom: entry('Reading room'), about: menu(page).getByRole('button', { name: /about/i }) };
      await separate({ explore: explore(page), ...options, timeline: timeline(page) });
      for (const option of Object.values(options)) await expect(option).toBeInViewport({ ratio: 1 });
      await capture(page, info, 'explore-menu');
    }
    await entry(index).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    const link = panel(page).locator(`a[href="${path}${id}/"]`).first();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${path}${id}/$`));
    await expect(heading(page)).toHaveText(record);
    await expect(heading(page)).toBeFocused();
    await expect(heading(page)).toBeInViewport();
    await fitsViewport(page);
    await separate({ title: heading(page), close: panel(page).getByRole('button', { name: /^close/i }),
      share: panel(page).getByRole('button', { name: /^copy link$/i }), breadcrumb: panel(page).getByRole('navigation', { name: /breadcrumb/i }).getByText(record).first() });
    if (id === '12') await capture(page, info, 'district-12');
    if (id === 'mags-flanagan') {
      await expect(panel(page).getByRole('link', { name: 'Mags Flanagan', exact: true }))
        .toHaveAttribute('href', /^https:\/\/thehungergames\.fandom\.com\/wiki\/Mags_Flanagan\?oldid=\d+$/);
    }
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(link).toBeVisible();
  }
});

test('games register links to all 75 years, including unarchived Games', async ({ page }) => {
  await page.goto('/games/');
  const urls = await panel(page).locator('a[href^="/games/"]').evaluateAll(anchors => anchors.map(a => a.getAttribute('href')));
  expect(new Set(urls.filter(path => /^\/games\/\d+\/$/.test(path ?? '')))).toEqual(new Set(Array.from({ length: 75 }, (_, i) => `/games/${i + 1}/`)));
  await panel(page).locator('a[href="/games/1/"]').first().click();
  await expect(heading(page)).toHaveText(/1st Hunger Games/i);
  await panel(page).getByRole('link', { name: /Games 2/ }).click();
  await expect(page).toHaveURL(/\/games\/2\/$/);
  await expect(panel(page)).toContainText(/no (?:game|separate) file|not (?:archived|recorded)|unknown/i);
  await page.reload();
  await expect(heading(page)).toHaveText(/2nd Hunger Games/i);
  await panel(page).getByRole('link', { name: /Games 3/ }).click();
  await expect(page).toHaveURL(/\/games\/3\/$/);
});

test('timeline switches ranges and opens the last Games', async ({ page }) => {
  await page.goto('/');
  const range = page.getByRole('combobox', { name: /timeline year range/i });
  const ruler = page.getByRole('group', { name: /Hunger Games timeline/i });
  const paths: string[] = [];
  for (let i = 0; i < 3; i++) {
    await range.selectOption(String(i));
    await expect(ruler.locator(`a[href="/games/${25 * (i + 1)}/"]`)).toBeAttached();
    paths.push(...await ruler.getByRole('link').evaluateAll(els => els.map(el => el.getAttribute('href')!)));
  }
  expect(paths).toEqual(Array.from({ length: 75 }, (_, i) => `/games/${i + 1}/`));
  await ruler.getByRole('link', { name: /75th Hunger Games/i }).click();
  await expect(heading(page)).toHaveText(/75th Hunger Games/i);
  await expect(ruler.locator('[aria-current="page"]')).toHaveAttribute('href', '/games/75/');
});

test('each Games URL serves its own prerendered record without JavaScript', async ({ request, page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The static responses are independent of viewport.');
  for (let year = 1; year <= 75; year++) {
    const response = await request.get(`/games/${year}/`);
    expect(response.status(), `Games ${year}`).toBe(200);
    const html = await response.text();
    const text = await page.evaluate(source => new DOMParser().parseFromString(source, 'text/html').querySelector('#panel-heading')?.textContent, html);
    expect(text, `Prerendered heading for Games ${year}`).toMatch(new RegExp(`\\b${year}(?:st|nd|rd|th)\\b`, 'i'));
    await response.dispose();
  }
});

test('legacy URL resolves on hydration and copies a link on the preview host', async ({ page }) => {
  // Capture the clipboard boundary without touching the developer’s system clipboard.
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: {
    writeText: async (value: string) => { document.documentElement.dataset.copiedByTest = value; },
  } }));
  await page.goto('/#/game/74');
  await expect(page).toHaveURL(/\/games\/74\/$/);
  await expect(heading(page)).toHaveText(/74th/i);
  await panel(page).getByRole('button', { name: 'Copy link' }).click();
  await expect(panel(page).getByRole('button', { name: /copied/i })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-copied-by-test', page.url());
});

test('dialog is keyboard operable and Escape returns focus without closing the record', async ({ page }) => {
  await page.goto('/districts/12/');
  const summary = explore(page);
  await summary.focus();
  await page.keyboard.press('Enter');
  const trigger = menu(page).getByRole('button', { name: /about/i });
  await expect(trigger).toBeVisible();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: /about/i });
  await expect(dialog).toBeVisible();
  const close = dialog.getByRole('button', { name: /close/i });
  await expect(close).toBeFocused();
  await separate({ close, heading: dialog.getByRole('heading', { level: 2 }), firstLink: dialog.getByRole('link').first() });
  await page.keyboard.press('Tab');
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await fitsViewport(page);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(await menu(page).getAttribute('open') === null ? summary : trigger).toBeFocused();
  await expect(page).toHaveURL(/\/districts\/12\/$/);
  await expect(heading(page)).toHaveText(/District 12/i);
});

test('both map editions expose district records and the geographic layers work', async ({ page }, info) => {
  await page.goto('/');
  const atlas = page.getByRole('region', { name: /interactive atlas/i });
  const districts = atlas.getByRole('button', { name: 'District map', exact: true });
  const geography = atlas.getByRole('button', { name: 'North America', exact: true });
  const records = atlas.getByRole('button', { name: /open district record/i });
  await expect(districts).toHaveAttribute('aria-pressed', 'true');
  // A collapsed SVG still exposes all fourteen accessible buttons: check the drawing itself.
  const map = atlas.locator('svg.panem-svg');
  const bounds = await map.boundingBox();
  expect(bounds?.width ?? 0, 'Map must have a usable drawing area').toBeGreaterThanOrEqual(280);
  expect(bounds?.height ?? 0, 'Map must have a usable drawing area').toBeGreaterThanOrEqual(180);
  await expect(map).toBeInViewport();
  await expect(records).toHaveCount(14);
  await geography.click();
  await expect(geography).toHaveAttribute('aria-pressed', 'true');
  await expect(records).toHaveCount(14);
  const layers = atlas.getByText('Map layers', { exact: true });
  await layers.click();
  const rail = atlas.getByRole('checkbox', { name: /rail/i });
  await rail.uncheck();
  await expect(atlas.locator('.rail-corridor')).toHaveCount(0);
  await rail.check();
  await expect(atlas.locator('.rail-corridor').first()).toBeAttached();
  await layers.click();
  await fitsViewport(page);
  await capture(page, info, 'north-america');
  await districts.click();
  await expect(districts).toHaveAttribute('aria-pressed', 'true');
  const twelve = atlas.getByRole('button', { name: /^District 12,/ });
  await twelve.focus();
  await twelve.press('ArrowRight');
  await expect(twelve).not.toBeFocused();
  const next = await page.locator(':focus').getAttribute('aria-label');
  const id = next?.match(/^District (\d+),/)?.[1] ?? (next?.includes('Capitol') ? 'capitol' : undefined);
  expect(id, 'Arrow navigation must focus another named map record').toBeTruthy();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/districts/${id}/$`));
  await expect(heading(page)).toBeFocused();
});

test('matching book and fan names lead to distinct records', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox', { name: /search/i });
  await search.fill('Katniss Everdeen');
  const results = page.getByRole('listbox').getByRole('option');
  await expect(results.first()).toContainText('Katniss Everdeen');
  await expect(results.first()).not.toContainText(/fan chronicle/i);
  const fan = results.filter({ hasText: /fan chronicle/i });
  await expect(fan.filter({ hasText: /75th Hunger Games/i })).toHaveCount(1);
  await fan.filter({ hasText: /74th Hunger Games/i }).click();
  await expect(page).toHaveURL(/\/games\/74\/#fan-chronicle$/);
  await expect(page.locator('#fan-chronicle > details')).toHaveJSProperty('open', true);
  await expect(page.locator('#fan-chronicle .fan-facts')).toBeVisible();
});

test('search results support keyboard selection', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox', { name: /search/i });
  await search.fill('Mags Flanagan');
  const result = page.getByRole('listbox').getByRole('option').first();
  await expect(result).toContainText(/Mags Flanagan/i);
  await separate({ search, result, timeline: timeline(page) });
  await result.click({ trial: true }); // Results may cover the map; the map must not intercept the result.
  await search.press('Enter');
  await expect(page).toHaveURL(/\/people\/mags-flanagan\/$/);
  await expect(heading(page)).toBeFocused();
});

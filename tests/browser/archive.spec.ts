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
const heading = (page: Page) => panel(page).getByRole('heading', { level: 1 }).first();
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

test('district records open with industry instead of a decorative plate', async ({ page }) => {
  await page.goto('/districts/6/');
  await expect(heading(page)).toHaveText(/District 6/i);
  await expect(panel(page).locator('.identity-plate')).toHaveCount(0);
  await expect(panel(page).locator('.district-facts')).toHaveCount(0);
  const industry = panel(page).locator('.dossier-byline');
  await expect(industry).toContainText('Transportation');
  await expect(industry).toContainText('Companion material');
  await expect(panel(page).getByText('Game files', { exact: true })).toHaveCount(0);
  await expect(panel(page).getByText('Best placement', { exact: true })).toHaveCount(0);
  await expect(panel(page).getByRole('heading', { name: /Victors on file/ })).toBeVisible();
  await expect(panel(page).getByRole('heading', { name: /Tribute appearances/ })).toBeVisible();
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

test('timeline page lists eras, every year and victor links', async ({ page }) => {
  await page.goto('/timeline/');
  await expect(heading(page)).toHaveText('Timeline');
  for (const era of ['Early Games', 'First Quarter Quell', 'Second Quarter', 'Second Quarter Quell', 'Third Quarter', 'Third Quarter Quell']) {
    await expect(panel(page).getByRole('heading', { name: era, exact: true })).toBeVisible();
  }
  const urls = await panel(page).locator('a[href^="/games/"]').evaluateAll(anchors => anchors.map(a => a.getAttribute('href')));
  expect(new Set(urls.filter(path => /^\/games\/\d+\/$/.test(path ?? '')))).toEqual(new Set(Array.from({ length: 75 }, (_, i) => `/games/${i + 1}/`)));
  const row73 = panel(page).locator('li').filter({ hasText: '73rd Hunger Games' });
  await expect(row73.getByRole('link', { name: 'District 2 male victor' })).toBeVisible();
  const row74 = panel(page).locator('li').filter({ hasText: '74th Hunger Games' });
  await row74.getByRole('link', { name: 'Katniss Everdeen' }).click();
  await expect(page).toHaveURL(/\/people\/katniss-everdeen\/$/);
  await expect(heading(page)).toHaveText(/Katniss Everdeen/i);
});

test('search page reads a shared query and groups results', async ({ page }) => {
  await page.goto('/search/?q=district%2012');
  const input = panel(page).getByRole('searchbox', { name: /search the archive/i });
  await expect(input).toHaveValue('district 12');
  await expect(panel(page).getByRole('heading', { name: 'Districts', exact: true })).toBeVisible();
  await expect(panel(page).getByRole('heading', { name: 'People', exact: true })).toBeVisible();
  await input.fill('74');
  await expect(page).toHaveURL(/\/search\/\?q=74$/);
  await expect(panel(page).getByRole('heading', { name: 'Games', exact: true })).toBeVisible();
  await panel(page).getByRole('link', { name: /74th Hunger Games/ }).first().click();
  await expect(page).toHaveURL(/\/games\/74\/$/);
  await expect(heading(page)).toHaveText(/74th Hunger Games/i);
});

test('one continuous timeline drags to Games 75 without changing the record', async ({ page, isMobile }) => {
  await page.goto('/');
  const ruler = timeline(page);
  await expect(page.getByRole('contentinfo').getByRole('combobox')).toHaveCount(0);
  await expect(page.getByRole('contentinfo').getByRole('button')).toHaveCount(0);
  const paths = await ruler.getByRole('link').evaluateAll(els => els.map(el => el.getAttribute('href')));
  expect(paths).toEqual(Array.from({ length: 75 }, (_, i) => `/games/${i + 1}/`));
  const last = ruler.locator('a[href="/games/75/"]');
  const remaining = () => ruler.evaluate(el => el.scrollWidth - el.clientWidth - el.scrollLeft);
  expect(await remaining()).toBeGreaterThan(100);
  const bounds = (await ruler.boundingBox())!;
  const y = bounds.y + bounds.height / 2;
  const x = (fraction: number) => bounds.x + fraction * bounds.width;
  if (isMobile) {
    // Send trusted touch input to Chromium; setting scrollLeft would miss blocked swipes.
    const cdp = await page.context().newCDPSession(page);
    try {
      for (let i = 0; i < 55 && await remaining() > 2; i++) {
        const before = await remaining();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x(.88), y }] });
        for (const fraction of [.70, .43, .12]) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x(fraction), y }] });
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect.poll(remaining, { message: 'Horizontal swipe should move the year strip' }).toBeLessThan(before);
      }
    } finally { await cdp.detach(); }
  } else {
    for (let i = 0; i < 12 && await remaining() > 2; i++) {
      const before = await remaining();
      await page.mouse.move(x(.88), y);
      await page.mouse.down();
      for (const fraction of [.70, .43, .12]) await page.mouse.move(x(fraction), y);
      await page.mouse.up();
      await expect.poll(remaining, { message: 'Mouse drag should move the year strip' }).toBeLessThan(before);
    }
  }
  await expect.poll(remaining).toBeLessThanOrEqual(2);
  await expect(last).toBeInViewport({ ratio: .95 });
  await expect(page).toHaveURL(url => url.pathname === '/');
  await expect(panel(page)).toHaveCount(0);
  if (isMobile) await last.tap(); else await last.click();
  await expect(heading(page)).toHaveText(/75th Hunger Games/i);
  await expect(last).toHaveAttribute('aria-current', 'page');
});

test('deep-linked year is revealed and the timeline supports keyboard navigation', async ({ page }) => {
  await page.goto('/games/51/');
  const ruler = timeline(page);
  const year = (n: number) => ruler.locator(`a[href="/games/${n}/"]`);
  await expect(year(51)).toHaveAttribute('aria-current', 'page');
  await expect(year(51)).toBeInViewport({ ratio: .95 });
  await year(51).focus();
  await page.keyboard.press('Home');
  await expect(year(1)).toBeFocused();
  await page.keyboard.press('End');
  await expect(year(75)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(year(74)).toBeFocused();
  await expect(year(74)).toBeInViewport({ ratio: .95 });
  await expect(page).toHaveURL(/\/games\/51\/$/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/games\/74\/$/);
  await expect(year(74)).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  await expect(year(51)).toHaveAttribute('aria-current', 'page');
  await expect(year(51)).toBeInViewport({ ratio: .95 });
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
  await expect(atlas.getByRole('heading', { name: /atlas of panem/i })).toHaveCount(0);
  await expect(atlas.getByText('Cartographic collection', { exact: true })).not.toBeVisible();
  await expect(districts).toHaveAttribute('aria-pressed', 'true');
  // A collapsed SVG still exposes all fourteen accessible buttons: check the drawing itself.
  const map = atlas.locator('svg.panem-svg');
  const bounds = await map.boundingBox();
  expect(bounds?.width ?? 0, 'Map must have a usable drawing area').toBeGreaterThanOrEqual(280);
  expect(bounds?.height ?? 0, 'Map must have a usable drawing area').toBeGreaterThanOrEqual(180);
  await expect(map).toBeInViewport();
  const switcher = atlas.getByRole('group', { name: 'Map view', exact: true });
  const mapBox = bounds!;
  const controlBox = (await switcher.boundingBox())!;
  const rightInset = mapBox.x + mapBox.width - controlBox.x - controlBox.width;
  const bottomInset = mapBox.y + mapBox.height - controlBox.y - controlBox.height;
  expect(rightInset, 'Map switch must be inside the drawing, at its right edge').toBeGreaterThanOrEqual(-1);
  expect(rightInset).toBeLessThanOrEqual(48);
  expect(bottomInset, 'Map switch must be inside the drawing, at its bottom edge').toBeGreaterThanOrEqual(-1);
  expect(bottomInset).toBeLessThanOrEqual(48);
  await expect(records).toHaveCount(14);
  if (info.project.use.hasTouch) await geography.tap(); else await geography.click();
  await expect(geography).toHaveAttribute('aria-pressed', 'true');
  await expect(panel(page), 'Map under the switch must not receive the click').toHaveCount(0);
  await geography.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(switcher.locator(':focus'), 'Map arrow-key handler must not steal switch focus').toHaveCount(1);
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
  await expect(results.first()).toContainText('Book canon');
  const fan = results.filter({ hasText: 'Fan-written' }).filter({ hasText: 'Non-canon' });
  await expect(fan.filter({ hasText: /75th Hunger Games/i })).toHaveCount(1);
  await fan.filter({ hasText: /74th Hunger Games/i }).click();
  await expect(page).toHaveURL(/\/games\/74\/#fan-chronicle$/);
  await expect(page.locator('#fan-chronicle > details')).toHaveJSProperty('open', true);
  await expect(page.locator('#fan-chronicle .fan-facts')).toBeVisible();
});

test('search labels film evidence without labeling missing records', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox', { name: /search/i });
  const first = page.getByRole('listbox').getByRole('option').first();
  await search.fill('73rd Hunger Games');
  await expect(first).toContainText('Film canon');
  await search.fill('District 5');
  await expect(first).toContainText('Book canon');
  await expect(first).toContainText('Power (Film canon)');
  await search.fill('2nd Hunger Games');
  await expect(first).toContainText('No Games file');
  await expect(first.locator('.evidence-tag')).toHaveCount(0);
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

test('search announces when no records match', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox', { name: /search/i });
  await search.fill('zzzzzz');
  const status = page.locator('.search-empty[role="status"][aria-live="polite"]');
  await expect(status).toContainText('No matching records');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await search.press('ArrowDown');
  await search.press('Enter');
  await expect(search).toHaveValue('zzzzzz');
  await expect(page).toHaveURL(/\/$/);
});

test('reduced motion leaves no running animations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const running = () => page.evaluate(() => document.getAnimations()
    .filter(animation => animation.playState === 'running' || animation.playState === 'pending').length);
  await page.goto('/');
  await page.getByRole('button', { name: 'North America' }).click();
  expect(await running()).toBe(0);
  await page.goto('/games/60/');
  await page.getByRole('link', { name: /Games 61/ }).click();
  expect(await running()).toBe(0);
  await expect(page).toHaveURL(/\/games\/61\/$/);
});

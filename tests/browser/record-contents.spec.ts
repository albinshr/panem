import { expect, test, type Page } from '@playwright/test';

async function gotoApp(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

async function sectionMetrics(page: Page, id: string) {
  return page.evaluate((sectionId) => {
    const target = document.getElementById(sectionId);
    if (!target) return null;
    const panel = target.closest('.panel');
    const usePanel = panel instanceof HTMLElement && /auto|scroll/.test(getComputedStyle(panel).overflowY);
    const containerTop = usePanel && panel ? panel.getBoundingClientRect().top : 0;
    const scrollTop = usePanel && panel ? panel.scrollTop : window.scrollY;
    return {
      hash: window.location.hash,
      scrollTop,
      targetTop: target.getBoundingClientRect().top - containerTop,
      active: document.querySelector('.record-contents a[aria-current="location"]')?.getAttribute('href'),
    };
  }, id);
}

test('detailed records expose the same contents pattern', async ({ page }) => {
  const cases = [
    ['/games/74/', ['Overview', 'Reaping', 'Tributes', 'Elimination', 'Fan canon', 'Sources']],
    ['/districts/12/', ['Overview', 'Victors', 'Tributes', 'Related', 'Sources']],
    ['/people/katniss-everdeen/', ['Overview', 'Score sheet', 'Related', 'Sources']],
    ['/tributes/074-marvel/', ['Overview', 'Score sheet', 'Related', 'Sources']],
    ['/tributes/fan-g001-d01-1/', ['Overview', 'Score sheet', 'Related', 'Sources']],
    ['/field-notes/1/', ['Overview', 'Account', 'Roster', 'Elimination', 'Source sections']],
  ] as const;

  for (const [path, labels] of cases) {
    await gotoApp(page, path);
    const contents = page.locator('.record-contents');
    await expect(contents).toBeVisible();
    for (const label of labels) {
      await expect(contents.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
  }
});

test('direct fragment load scrolls to the record section', async ({ page }) => {
  await gotoApp(page, '/games/74/#record-roster');
  await expect.poll(async () => (await sectionMetrics(page, 'record-roster'))?.scrollTop ?? 0).toBeGreaterThan(50);
  const metrics = await sectionMetrics(page, 'record-roster');
  expect(metrics?.hash).toBe('#record-roster');
  expect(metrics?.targetTop).toBeGreaterThan(35);
  expect(metrics?.targetTop).toBeLessThan(150);
  expect(metrics?.active).toBe('#record-roster');
});

test('contents links navigate in-page and expose the current location', async ({ page }) => {
  await gotoApp(page, '/games/74/');
  const link = page.locator('.record-contents a[href="#record-roster"]');
  await link.click();
  await expect(page).toHaveURL(/#record-roster$/);
  await expect.poll(async () => (await sectionMetrics(page, 'record-roster'))?.scrollTop ?? 0).toBeGreaterThan(50);
  const metrics = await sectionMetrics(page, 'record-roster');
  expect(metrics?.targetTop).toBeGreaterThan(35);
  expect(metrics?.targetTop).toBeLessThan(150);
  await expect(link).toHaveAttribute('aria-current', 'location');

  const sourcesLink = page.locator('.record-contents a[href="#record-sources"]');
  await sourcesLink.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#record-sources$/);
  await expect.poll(async () => (await sectionMetrics(page, 'record-sources'))?.active ?? '').toBe('#record-sources');
});

test('fan edition fragment links scroll on the static reader', async ({ page }) => {
  await gotoApp(page, '/field-notes/1/#fan-roster');
  await expect.poll(async () => (await sectionMetrics(page, 'fan-roster'))?.scrollTop ?? 0).toBeGreaterThan(50);
  const metrics = await sectionMetrics(page, 'fan-roster');
  expect(metrics?.hash).toBe('#fan-roster');
  expect(metrics?.targetTop).toBeGreaterThan(35);
  expect(metrics?.targetTop).toBeLessThan(170);
});

test('phone contents stay in the record flow without covering the map', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1024) > 800, 'phone-only layout check');
  await gotoApp(page, '/games/74/');
  const contentsBox = await page.locator('.record-contents').boundingBox();
  const mapBox = await page.locator('.map-stage, .arena-atlas').first().boundingBox();
  expect(contentsBox).not.toBeNull();
  expect(mapBox).not.toBeNull();
  expect(contentsBox!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(contentsBox!.y).toBeGreaterThanOrEqual(mapBox!.y + mapBox!.height - 1);
});

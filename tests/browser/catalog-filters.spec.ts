import { expect, test, type Page } from '@playwright/test';

function facet(page: Page, label: string) {
  return page.locator('#archive-panel .facet-field', { hasText: label }).locator('select');
}

test('people catalog facets compose, restore from the URL, and survive browser Back', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop coverage');
  await page.goto('/people/', { waitUntil: 'networkidle' });
  const panel = page.locator('#archive-panel');
  const rows = panel.locator('.index-list li');
  await expect(rows).toHaveCount(149);

  await facet(page, 'District').selectOption('12');
  await facet(page, 'Record kind').selectOption('victor');
  await facet(page, 'Games year').selectOption('74');
  await expect(page).toHaveURL(/district=12/);
  await expect(page).toHaveURL(/kind=victor/);
  await expect(page).toHaveURL(/year=74/);
  await expect(rows).toHaveCount(2);
  await expect(panel.locator('.index-list')).toContainText('Katniss Everdeen');
  await expect(panel.locator('.index-list')).toContainText('Peeta Mellark');

  await panel.getByRole('searchbox', { name: 'Filter people' }).fill('katniss');
  await expect(rows).toHaveCount(1);
  await expect(panel.getByRole('button', { name: 'Clear text filter' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Clear District filter' })).toBeVisible();

  await page.reload({ waitUntil: 'networkidle' });
  await expect(rows).toHaveCount(1);
  await expect(facet(page, 'District')).toHaveValue('12');
  await expect(facet(page, 'Record kind')).toHaveValue('victor');
  await expect(facet(page, 'Games year')).toHaveValue('74');

  await panel.getByLabel('Sort by').selectOption('order');
  await expect(page).toHaveURL(/sort=order/);
  await page.goBack({ waitUntil: 'networkidle' });
  await expect(page).not.toHaveURL(/sort=order/);
  await expect(panel.getByLabel('Sort by')).toHaveValue('name');
  await expect(rows).toHaveCount(1);

  await panel.getByRole('button', { name: 'Clear District filter' }).click();
  await expect(page).not.toHaveURL(/district=12/);
  await expect(facet(page, 'District')).toHaveValue('');
  await panel.getByRole('button', { name: 'Clear all' }).click();
  await expect(rows).toHaveCount(149);
  await expect(page).toHaveURL(/\/people\/$/);
});

test('games catalog facets compose while primary and fan continuity stay separate', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop coverage');
  await page.goto('/games/', { waitUntil: 'networkidle' });
  const panel = page.locator('#archive-panel');
  const rows = panel.locator('.index-list li');

  await facet(page, 'Primary coverage').selectOption('detailed-file');
  await facet(page, 'Fan coverage').selectOption('edition');
  await facet(page, 'Evidence').selectOption('book');
  const filteredCount = await rows.count();
  expect(filteredCount).toBeGreaterThan(0);
  expect(filteredCount).toBeLessThan(75);
  for (const row of await rows.all()) {
    await expect(row.locator('.coverage-tag--primary')).toHaveText('Detailed file');
    await expect(row.locator('.coverage-tag--fan')).toHaveText('Fan edition');
  }
  await expect(rows.first().locator('.coverage-tag--primary')).not.toHaveClass(/coverage-tag--fan/);

  await panel.getByRole('button', { name: 'Clear Primary coverage filter' }).click();
  await expect(page).not.toHaveURL(/primary=detailed-file/);
  await expect(facet(page, 'Fan coverage')).toHaveValue('edition');
});

test('district catalog facets derive region, industry, and evidence with an empty-state reset', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop coverage');
  await page.goto('/districts/', { waitUntil: 'networkidle' });
  const panel = page.locator('#archive-panel');
  const rows = panel.locator('.index-list li');

  await facet(page, 'Region').selectOption('Appalachia');
  await facet(page, 'Industry').selectOption('Coal mining');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('District 12');
  await expect(facet(page, 'Evidence')).toBeVisible();

  await panel.getByRole('searchbox', { name: 'Filter districts' }).fill('no-such-district');
  await expect(rows).toHaveCount(0);
  await expect(panel).toContainText('No matches.');
  await panel.getByRole('button', { name: 'Reset filters' }).click();
  await expect(rows).toHaveCount(14);
});

test('desktop catalog uses multiple columns while phone widths stay in one readable column', async ({ page }, testInfo) => {
  await page.goto('/people/', { waitUntil: 'networkidle' });
  const rows = page.locator('#archive-panel .index-list li');
  if (testInfo.project.name === 'desktop') {
    const first = await rows.nth(0).boundingBox();
    const second = await rows.nth(1).boundingBox();
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    expect(Math.abs(first!.x - second!.x)).toBeGreaterThan(100);
  }

  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(100);
    const first = await rows.nth(0).boundingBox();
    const second = await rows.nth(1).boundingBox();
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    expect(Math.abs(first!.x - second!.x)).toBeLessThan(5);
    expect(first!.width).toBeLessThanOrEqual(viewport.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width + 1);
  }
});

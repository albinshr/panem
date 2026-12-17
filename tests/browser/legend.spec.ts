import { expect, test } from '@playwright/test';

test('map and timeline legends fit compact viewports and explain visible symbols', async ({ page }) => {
  for (const [width, height] of [[320, 568], [844, 390], [700, 360]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.ruler-canon-key')).toBeVisible();
    await expect(page.locator('.ruler-canon-key')).toContainText('canon');

    const districtLegend = page.locator('.atlas-legend summary');
    await districtLegend.click();
    const districtPopover = page.locator('.legend-popover');
    await expect(districtPopover).toBeVisible();
    await expect(districtPopover).toContainText('District boundary');
    await expect(districtPopover).toContainText('Selected district');
    await expect(districtPopover.getByRole('link', { name: 'More map notes' })).toHaveAttribute('href', '/reading-room/#map-guide');
    let box = await districtPopover.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    expect(box!.y + box!.height).toBeLessThanOrEqual(height);

    await page.getByRole('button', { name: 'North America', exact: true }).click();
    await page.locator('.atlas-layers summary').first().click();
    const layerPopover = page.locator('.atlas-layers fieldset');
    await expect(layerPopover).toBeVisible();
    await expect(page.getByRole('checkbox', { name: /Production zones/ })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Rail corridors/ })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Ruins & routes/ })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Capitol claims/ })).not.toBeChecked();
    for (const label of ['Flooded water', 'Arena and ruin markers', 'District core', 'Selected district']) {
      await expect(layerPopover).toContainText(label);
    }
    for (const swatch of ['production', 'rail', 'route', 'admin', 'water', 'poi', 'core', 'selected']) {
      await expect(layerPopover.locator(`.swatch-${swatch}`).first()).toBeVisible();
    }
    box = await layerPopover.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    expect(box!.y + box!.height).toBeLessThanOrEqual(height);
  }
});

test('legend notes link opens the longer map explanations', async ({ page }) => {
  await page.goto('/');
  await page.locator('.atlas-legend summary').click();
  await page.getByRole('link', { name: 'More map notes' }).click();
  await expect(page).toHaveURL(/\/reading-room\/#map-guide$/);
  await expect(page.locator('#map-guide')).toBeInViewport();
  await expect(page.locator('#map-guide')).toContainText('Reading the map');
});

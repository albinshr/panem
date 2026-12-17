import { expect, test } from '@playwright/test';

test('mixed search results are grouped and can be filtered by type', async ({ page }) => {
  await page.goto('/');
  const input = page.getByLabel('Search the archives');
  await input.fill('district 12');
  const results = page.locator('.search-results');

  await expect(results.getByRole('group', { name: /Districts/ })).toBeVisible();
  await expect(results.getByRole('group', { name: /People/ })).toBeVisible();
  await expect(results.getByRole('group', { name: /Tributes/ })).toBeVisible();
  await expect(results.locator('.search-group-heading').filter({ hasText: 'Tributes' })).toContainText('result');

  await page.getByLabel('Filter search results by type').selectOption('tribute');
  await expect(results.locator('[role="group"]')).toHaveCount(1);
  await expect(results.locator('.search-group-heading')).toContainText('Tributes');
  await expect(results.locator('[role="option"]').first()).toContainText('District 12');

  await page.getByLabel('Filter search results by type').selectOption('all');
  expect(await results.locator('[role="group"]').count()).toBeGreaterThan(2);
});

test('fan-written records stay in a separate search group', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search the archives').fill('Tilley Cutler');
  const results = page.locator('.search-results');
  await expect(results.locator('.search-group-heading').filter({ hasText: 'Fan-written records' })).toBeVisible();
  await expect(results.locator('[role="option"]').filter({ hasText: 'Tilley Cutler' })).toContainText('Fan-written');
  await expect(results.locator('.search-group-heading').filter({ hasText: 'People' })).toHaveCount(0);
  await expect(results.locator('.search-group-heading').filter({ hasText: 'Tributes' })).toHaveCount(0);
});

test('keyboard and pointer selection work across grouped search results', async ({ page }) => {
  await page.goto('/');
  const input = page.getByLabel('Search the archives');
  await input.fill('district 12');
  const options = page.locator('.search-result');

  await input.press('ArrowDown');
  await expect(options.first()).toHaveClass(/active/);
  await input.press('ArrowDown');
  await expect(options.nth(1)).toHaveClass(/active/);
  await input.press('ArrowUp');
  await expect(options.first()).toHaveClass(/active/);
  await input.press('Enter');
  await expect(page).toHaveURL(/\/districts\/12\/$/);

  await input.fill('nightlock');
  await expect(page.locator('.search-group-heading').filter({ hasText: 'Theories' })).toBeVisible();
  await page.locator('[role="option"]').filter({ hasText: 'Did Foxface know the berries were nightlock' }).click();
  await expect(page).toHaveURL(/\/theories\/foxface-nightlock\/$/);

  await page.goto('/');
  await page.getByLabel('Search the archives').fill('district 12');
  await page.getByLabel('Search the archives').press('Escape');
  await expect(page.locator('.search-results')).toHaveCount(0);
});

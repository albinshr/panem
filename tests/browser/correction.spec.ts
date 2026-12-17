import { expect, test } from '@playwright/test';

async function correctionParams(page: import('@playwright/test').Page) {
  const link = page.getByRole('link', { name: 'Report a correction' }).first();
  await expect(link).toBeVisible();
  return new URL(await link.getAttribute('href')!).searchParams;
}

test('primary records expose prefilled correction context', async ({ page }) => {
  await page.goto('/districts/12/');
  const params = await correctionParams(page);
  expect(params.get('template')).toBe('data-correction.yml');
  expect(params.get('record')).toBe('district /districts/12/');
  expect(params.get('continuity')).toBe('book canon');
  expect(params.get('source-revision')).toContain('District 12 revision');
});

test('fan-written editions and tribute records expose separate continuity and revision context', async ({ page }) => {
  await page.goto('/field-notes/74/');
  let params = await correctionParams(page);
  expect(params.get('record')).toBe('fan-written game account /field-notes/74/');
  expect(params.get('continuity')).toBe('fan-written continuity');
  expect(params.get('source-revision')).toContain('revision');

  await page.goto('/tributes/fan-g074-d01-1/');
  params = await correctionParams(page);
  expect(params.get('record')).toBe('fan-written tribute /tributes/fan-g074-d01-1/');
  expect(params.get('continuity')).toBe('fan-written continuity');
  expect(params.get('source-revision')).toContain('revision');
});

test('embedded fan accounts carry a separate correction link beside the primary record link', async ({ page }) => {
  await page.goto('/games/74/');
  const links = page.getByRole('link', { name: 'Report a correction' });
  await expect(links).toHaveCount(2);
  const records = [];
  for (const link of await links.all()) records.push(new URL(await link.getAttribute('href')!).searchParams.get('record'));
  expect(records).toContain('game /games/74/');
  expect(records).toContain('fan-written game account /games/74/#fan-chronicle');
});

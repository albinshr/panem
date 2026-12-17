import { expect, test } from '@playwright/test';

test('74th Games: ranking bands precede two living victors, in both separate continuities', async ({ page }) => {
  await page.goto('/games/74/');
  const primary = page.locator('#primary-elimination-order');
  const rows = primary.locator('li[data-tribute-id]');
  await expect(rows).toHaveCount(24);
  await expect(rows.first()).toHaveAttribute('data-tribute-id', '074-d9-male');
  await expect(primary.locator('[data-band="rank"]').nth(1)).toContainText('14th–23rd');
  const winners = primary.locator('[data-band="victor"]');
  await expect(winners.getByRole('link')).toHaveCount(2);
  await expect(winners).not.toContainText(/Death recorded|Attributed to/);
  await expect(primary.locator('[data-tribute-id="074-rue"]').getByRole('link', { name: 'Rue', exact: true })).toHaveAttribute('href', '/tributes/074-rue/');
  await expect(primary.locator('[data-tribute-id="074-drove"]')).toContainText('Fate not listed');
  const fan = page.locator('#fan-chronicle .elimination-study');
  await expect(fan.locator('li[data-tribute-id]')).toHaveCount(24);
  await expect(fan.locator('[data-band="victor"] li[data-tribute-id]')).toHaveCount(2);
  await expect(fan.locator('[data-band="unknown"]')).toContainText('Place not listed');
});

test('75th Games: six documented survivors; six unplaced in the fan roster are not described as deaths', async ({ page }) => {
  await page.goto('/games/75/');
  const primary = page.locator('#primary-elimination-order');
  await expect(primary).toContainText('before a victor could be crowned');
  await expect(primary.locator('[data-band="survivor"] li[data-tribute-id]')).toHaveCount(6);
  await expect(primary.locator('[data-band="victor"]')).toHaveCount(0);
  const fan = page.locator('#fan-chronicle .elimination-study');
  await expect(fan).toContainText('No victor was named');
  await expect(fan.locator('[data-band="unknown"] li[data-tribute-id]')).toHaveCount(6);
  await expect(fan.locator('[data-band="unknown"]')).not.toContainText(/Death recorded|killed|survived/i);
});

test('fan-only page keeps rank, age and district in one visible roster; victor-index page invents no timeline', async ({ page }) => {
  await page.goto('/games/13/');
  const roster = page.locator('#fan-chronicle .fan-register');
  await expect(roster).toContainText('Fan roster by district');
  await expect(roster.locator('.file-tribute')).toHaveCount(24);
  const victorRow = roster.locator('#fan-g013-d02-1');
  await expect(victorRow).toContainText('Hadrian Banks');
  await expect(victorRow).toContainText('Age 18');
  await expect(victorRow).toContainText('1st');
  await expect(roster.locator('.file-district').filter({ hasText: 'Hadrian Banks' })).toContainText('District 2');
  expect(await roster.evaluate(el => el.getBoundingClientRect().right <= window.innerWidth + 1)).toBe(true);
  await page.goto('/games/26/');
  await expect(page.locator('#fan-chronicle')).toContainText('Agnes Merlo');
  await expect(page.locator('#fan-chronicle .elimination-study')).toHaveCount(0);
});

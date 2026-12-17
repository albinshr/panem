import { expect, test } from '@playwright/test';

test('the daily arena runs a fan what-if and returns to the archive', async ({ page }) => {
  await page.goto('/arena/');
  const panel = page.locator('#archive-panel');
  await expect(panel.locator('h1')).toHaveText('Daily arena');
  await expect(panel).toContainText('generated what-if');
  await expect(panel).toContainText('separate from fan chronicle continuity and Hunger Games canon');
  await expect(panel).toContainText('The Hunger Games Archives Wiki contributors');
  await expect(panel).toContainText('portraits are AI interpretations');

  const tribute = panel.locator('input[name="daily-arena-tribute"]').first();
  await expect(tribute).toBeVisible();
  await tribute.check();
  await panel.locator('input[name="daily-arena-gift"][value="rope"]').check();
  await panel.getByRole('button', { name: 'Start what-if' }).click();

  await expect(panel).toContainText('Locked picks');
  await expect(panel).toContainText('Arena log');
  await expect(panel.locator('.arena-credits strong')).toHaveText('2');

  await panel.getByRole('button', { name: 'Reveal next event' }).click();
  await page.reload();
  await expect(panel).toContainText('Locked picks');
  await expect(panel.locator('.arena-credits strong')).toHaveText('2');
  await expect(panel.getByRole('button', { name: 'Start what-if' })).toHaveCount(0);

  await panel.getByRole('button', { name: 'Skip to result' }).click();
  await expect(panel.locator('.arena-result')).toContainText('What-if result');
  await expect(panel.locator('.arena-result')).toContainText('Written victor');
  await panel.getByRole('link', { name: 'Open winner' }).click();
  await expect(page).toHaveURL(/\/tributes\/fan-/);
  await expect(panel.locator('h1')).not.toHaveText('Daily arena');
});

test('the daily arena explains the fan-canon requirement and can enable it', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('panem:fan-canon', 'off'));
  await page.goto('/arena/');
  const panel = page.locator('#archive-panel');
  await expect(panel).toContainText('Fan-written rosters required');
  await expect(panel.locator('input[name="daily-arena-tribute"]')).toHaveCount(0);

  await panel.getByRole('button', { name: 'Turn on fan canon' }).click();
  await expect(panel.locator('input[name="daily-arena-tribute"]').first()).toBeVisible();
  await expect(panel).toContainText('Choose a sponsor gift');
});

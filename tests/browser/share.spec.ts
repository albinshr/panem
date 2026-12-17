import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const policy = readFileSync('public/_headers', 'utf8').match(/Content-Security-Policy: (.+)/)![1];

test('native share button shares the record URL when available', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async ({ url }: ShareData) => { document.documentElement.dataset.nativeShare = url ?? ''; },
    });
  });
  await page.goto('/games/74/');
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-native-share', page.url());
});

test('records and map controls work with production CSP and clipboard permission denied', async ({ page }) => {
  const violations: string[] = [];
  await page.exposeFunction('reportViolation', (name: string) => violations.push(name));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', e => (window as unknown as { reportViolation: (s: string) => void }).reportViolation(e.violatedDirective));
    Object.defineProperty(navigator, 'doNotTrack', { value: '1' });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('Denied')) } });
  });
  await page.route('**/games/74/', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'Content-Security-Policy': policy } });
  });
  await page.goto('/games/74/');
  await page.getByRole('button', { name: 'Copy link' }).click();
  const manual = page.getByRole('dialog', { name: 'Share this record' });
  await expect(manual.getByRole('textbox')).toHaveValue(page.url());
  await manual.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Panem map', exact: true }).click();
  await page.getByRole('button', { name: 'North America', exact: true }).click();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  expect(violations).toEqual([]);
});

import { test, expect } from '@playwright/test';

test('geographic district badges remain distinct on a short landscape screen', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.getByRole('button', { name: 'North America', exact: true }).click();
  const badges = page.locator('.district-label-badge');
  await expect(badges).toHaveCount(14);
  const overlap = () => badges.evaluateAll(elements => {
    const boxes = elements.map(el => el.getBoundingClientRect());
    return boxes.some((a,i) => boxes.slice(i+1).some(b =>
      Math.min(a.right,b.right)-Math.max(a.left,b.left)>0.5 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>0.5));
  });
  await expect.poll(overlap).toBe(false);
  const zoom = page.getByRole('button', { name: 'Zoom out', exact: true });
  for (let i=0; i<6 && await zoom.isEnabled(); i++) await zoom.click();
  await expect(zoom).toBeDisabled();
  await expect.poll(overlap).toBe(false);
  await expect(page.getByRole('contentinfo')).toBeInViewport();
});

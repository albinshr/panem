import { expect, test } from '@playwright/test';

test('a guided tour moves across records, supports keyboard and browser navigation, and exits in place', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop navigation coverage');
  await page.goto('/');
  await page.getByRole('link', { name: 'Katniss and District 12' }).click();

  const controls = page.locator('.tour-controls');
  await expect(page).toHaveURL(/\/districts\/12\/\?.*tour=katniss-district-12&stop=1/);
  await expect(controls).toContainText('Katniss and District 12 · Stop 1 of 5');
  await expect(controls).toContainText('Start in the home district');
  await expect(page.locator('#panel-heading')).toContainText(/District 12/i);

  await controls.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL(/\/games\/74\/\?.*tour=katniss-district-12&stop=2/);
  await expect(controls).toContainText('Katniss and District 12 · Stop 2 of 5');
  await expect(page.locator('#panel-heading')).toContainText(/74th Hunger Games/i);

  await page.goBack();
  await expect(page).toHaveURL(/\/districts\/12\/\?.*tour=katniss-district-12&stop=1/);
  await expect(controls).toContainText('Katniss and District 12 · Stop 1 of 5');
  await expect(page.locator('#panel-heading')).toContainText(/District 12/i);

  await page.goForward();
  await expect(controls).toContainText('Katniss and District 12 · Stop 2 of 5');
  await controls.getByRole('button', { name: 'Next' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/people\/katniss-everdeen\/\?.*tour=katniss-district-12&stop=3/);
  await expect(controls).toContainText('Katniss and District 12 · Stop 3 of 5');

  await controls.getByRole('button', { name: 'Restart' }).click();
  await expect(page).toHaveURL(/\/districts\/12\/\?.*tour=katniss-district-12&stop=1/);
  await expect(controls).toContainText('Katniss and District 12 · Stop 1 of 5');

  await controls.getByRole('button', { name: 'Next' }).click();
  await expect(controls).toContainText('Katniss and District 12 · Stop 2 of 5');
  await controls.getByRole('button', { name: 'Exit tour' }).click();
  await expect(page).toHaveURL(/\/games\/74\/(?:$|\?(?!.*tour=))/);
  await expect(controls).toHaveCount(0);
  await expect(page.locator('#panel-heading')).toContainText(/74th Hunger Games/i);
});

test('a shared tour link restores the first stop on a phone without covering the record', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-360', 'mobile layout coverage');
  await page.goto('/districts/12/?tour=katniss-district-12&stop=1');
  const controls = page.locator('.tour-controls');
  await expect(controls).toBeVisible();
  await expect(controls).toContainText('Katniss and District 12 · Stop 1 of 5');
  const heading = page.locator('#panel-heading');
  await expect(heading).toContainText(/District 12/i);

  const controlBox = await controls.boundingBox();
  const headingBox = await heading.boundingBox();
  if (!controlBox || !headingBox) throw new Error('Tour controls or record heading has no box');
  expect(controlBox.y + controlBox.height).toBeLessThanOrEqual(headingBox.y + 1);

  await controls.getByRole('button', { name: 'Next' }).tap();
  await expect(page).toHaveURL(/\/games\/74\/\?.*tour=katniss-district-12&stop=2/);
  await expect(controls).toContainText('Katniss and District 12 · Stop 2 of 5');
  await expect(page.locator('#panel-heading')).toContainText(/74th Hunger Games/i);
});

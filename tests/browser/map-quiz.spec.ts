import { expect, test, type Page } from '@playwright/test';

async function deterministicQuiz(page: Page) {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Map quiz' }).click();
}

test('map quiz gives keyboard feedback, accepts a correct map click, and restores normal selection', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop pointer and keyboard coverage');
  await deterministicQuiz(page);
  const quiz = page.locator('.map-quiz-card');
  await expect(quiz.locator('h2')).toHaveText('Which district is known for luxury goods?');

  await quiz.locator('select').selectOption('2');
  await quiz.getByRole('button', { name: 'Answer' }).focus();
  await page.keyboard.press('Enter');
  await expect(quiz.locator('.map-quiz-result')).toContainText('Not quite.');
  await expect(quiz.locator('.map-quiz-result')).toContainText('District 1 is known for luxury goods.');
  await expect(quiz.getByRole('link', { name: 'Open District 1' })).toBeVisible();

  await quiz.getByRole('button', { name: 'Next question' }).click();
  await expect(quiz.locator('h2')).toHaveText('Which district is known for masonry and peacekeeper training?');
  await page.locator('.legacy-region.district-2').click();
  await expect(quiz.locator('.map-quiz-result')).toContainText('Correct.');
  await expect(quiz.getByRole('link', { name: 'Open District 2' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole('button', { name: 'End quiz' }).click();
  await page.locator('.legacy-region.district-2').click();
  await expect(page).toHaveURL(/\/districts\/2\/$/);
  await expect(page.locator('#panel-heading')).toContainText('District 2');
});

test('map quiz accepts a touch answer on the map', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-360', 'touch coverage');
  await deterministicQuiz(page);
  const quiz = page.locator('.map-quiz-card');
  await expect(quiz.locator('h2')).toHaveText('Which district is known for luxury goods?');
  await page.locator('.legacy-region.district-1').tap();
  await expect(quiz.locator('.map-quiz-result')).toContainText('Correct.');
  await expect(quiz.locator('.map-quiz-result')).toContainText('District 1 is known for luxury goods.');
});

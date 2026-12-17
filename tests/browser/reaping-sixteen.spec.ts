import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { dateKey } from '../../src/features/engagement/date';
import { puzzleForDate } from '../../src/features/reaping-sixteen/puzzles';
import { GameFileSchema, PersonSchema } from '../../src/types/schema';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJsonDirectory = (directory: string): unknown[] => fs.readdirSync(directory)
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) => JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')));
const games = readJsonDirectory(path.join(repoRoot, 'src/data/games')).map((record) => GameFileSchema.parse(record));
const people = readJsonDirectory(path.join(repoRoot, 'src/data/people')).map((record) => PersonSchema.parse(record));

test('reaping sixteen loads a daily board, persists progress, and sends result events once', async ({ page }) => {
  const puzzle = puzzleForDate(dateKey(), games, people);
  expect(puzzle).not.toBeNull();
  const group = puzzle!.groups[0];
  await page.addInitScript(() => {
    const target = window as unknown as { __metricEvents: string[] };
    target.__metricEvents = [];
    const sendBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, data) => {
      if (data instanceof Blob) {
        void data.text().then((text) => {
          const body = JSON.parse(text) as { event?: unknown };
          if (typeof body.event === 'string') target.__metricEvents.push(body.event);
        });
      }
      return sendBeacon(url, data);
    };
  });
  const metricEvents = () => page.evaluate(() => (window as unknown as { __metricEvents: string[] }).__metricEvents);

  await page.goto('/reaping/');
  const panel = page.locator('#archive-panel');
  await expect(panel.locator('h1')).toHaveText('Reaping Sixteen');
  await expect(panel.locator('.tile')).toHaveCount(16);
  await expect(panel.locator('.tile[data-group]')).toHaveCount(0);

  for (const item of group.items) {
    await panel.getByRole('button', { name: item.name, exact: true }).click();
  }
  await panel.getByRole('button', { name: 'Submit' }).click();
  await expect(panel.locator('.reaping-notice')).toContainText(`Group found: ${group.label}.`);
  await expect(panel.locator('.tile[data-group]')).toHaveCount(4);
  await expect.poll(async () => (await metricEvents()).filter((event) => event === 'reaping_started')).toHaveLength(1);

  await page.reload();
  await expect(panel.locator('.reaping-groups')).toContainText('Solved groups');
  await expect(panel.getByRole('link', { name: group.items[0].name, exact: true })).toBeVisible();

  for (const remainingGroup of puzzle!.groups.slice(1)) {
    for (const item of remainingGroup.items) {
      await panel.getByRole('button', { name: item.name, exact: true }).click();
    }
    await panel.getByRole('button', { name: 'Submit' }).click();
  }
  await expect(panel.locator('.end-card')).toContainText('Solved');
  await expect.poll(async () => (await metricEvents()).filter((event) => event === 'reaping_solved')).toHaveLength(1);
  expect((await metricEvents()).filter((event) => event === 'reaping_started')).toHaveLength(0);

  await page.reload();
  await expect(panel.locator('.end-card')).toContainText('Solved');
  await expect.poll(async () => (await metricEvents()).filter((event) => event === 'pageview')).toHaveLength(1);
  expect(await metricEvents()).not.toContain('reaping_started');
  expect(await metricEvents()).not.toContain('reaping_solved');

  await panel.getByRole('link', { name: group.items[0].name, exact: true }).click();
  await expect(page).toHaveURL(/\/(people|tributes)\//);
  await expect(panel.locator('h1')).not.toHaveText('Reaping Sixteen');
});

test('the home atlas links to reaping sixteen', async ({ page }) => {
  await page.goto('/');
  await page.locator('.atlas-guide-links').getByRole('link', { name: 'Reaping Sixteen' }).click();
  await expect(page).toHaveURL(/\/reaping\/$/);
  await expect(page.locator('#archive-panel h1')).toHaveText('Reaping Sixteen');
});

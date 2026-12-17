import { expect, test, type Locator, type Page } from '@playwright/test';

const districtMarks = [...Array.from({ length: 13 }, (_, i) => String(i + 1)), 'C'].sort();

async function checkOceans(atlas: Locator) {
  const oceans = atlas.locator('.atlas-sea-names text');
  const visible = [];
  for (const ocean of await oceans.all()) {
    if (!await ocean.isVisible()) continue;
    visible.push(await ocean.textContent());
    const offshore = await ocean.evaluate(node => {
      const text = node as SVGTextElement;
      const box = text.getBBox();
      const land = Array.from(text.ownerSVGElement!.querySelectorAll<SVGPathElement>('.legacy-region'));
      // The lettering and the original paths share map coordinates. Check the
      // whole type box, including the space between and above the letters.
      for (let col = 0; col <= 40; col++) for (let row = 0; row <= 8; row++) {
        const p = new DOMPoint(box.x + box.width * col / 40, box.y + box.height * row / 8);
        if (land.some(region => region.isPointInFill(p))) return false;
      }
      return getComputedStyle(text).pointerEvents === 'none';
    });
    expect(offshore, `${await ocean.textContent()} should occupy only open water and accept no taps`).toBe(true);
  }
  return visible;
}

async function pan(page: Page, atlas: Locator) {
  const canvas = atlas.locator('.panem-svg');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const content = atlas.locator('.map-content');
  const start = await content.getAttribute('transform');
  const x = box.x + box.width * .35, y = box.y + box.height * .48;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 38, y + 20, { steps: 5 });
  await page.mouse.up();
  await expect(content).not.toHaveAttribute('transform', start!);
}

test('map type stays offshore; district numbers still open the full records', async ({ page, isMobile }) => {
  const sizes = isMobile ? [[320, 568], [390, 844]] : [[1440, 900], [844, 390]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const atlas = page.getByRole('region', { name: 'Interactive atlas of Panem' });
    await expect(atlas.getByRole('button', { name: 'District map', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => document.fonts.ready);
    for (const edition of ['District map', 'North America']) {
      await atlas.getByRole('button', { name: edition, exact: true }).click();
      const legacy = edition === 'District map';
      const marks = atlas.locator(legacy ? '.legacy-labels text' : '.district-label-layer text');
      expect((await marks.allTextContents()).sort()).toEqual(districtMarks);
      await expect(atlas.getByRole('button', { name: /^District 12, Coal\b/i })).toHaveCount(1);
      await expect(atlas.getByRole('button', { name: /^The Capitol\b/ })).toHaveCount(1);
      if (legacy) expect(await checkOceans(atlas)).toHaveLength(width === 1440 ? 2 : 0);
      await atlas.getByRole('button', { name: 'Zoom in', exact: true }).click();
      await pan(page, atlas);
      expect((await marks.allTextContents()).sort()).toEqual(districtMarks);
      if (legacy) await checkOceans(atlas);
      await atlas.getByRole('button', { name: 'Reset map view' }).click();
      if (legacy) {
        // The printed number itself is non-interactive; tapping straight through
        // it must reach the district path underneath.
        const number = marks.filter({ hasText: /^12$/ });
        expect(await number.evaluate(el => getComputedStyle(el).pointerEvents)).toBe('none');
      }
      const number = marks.filter({ hasText: /^12$/ });
      await number.scrollIntoViewIfNeeded();
      const b = (await number.boundingBox())!;
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
      await expect(page).toHaveURL(/\/districts\/12\/(?:\?|$)/);
      await expect(page.locator('#panel-heading')).toContainText('District 12');
      await expect(page.locator('#archive-panel')).toContainText(/coal/i);
      await page.goto('/');
    }
  }
});

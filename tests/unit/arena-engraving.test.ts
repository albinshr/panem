import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ArenaEngraving from '../../src/features/arena/ArenaEngraving';
import { referenceArenaStudy } from '../../src/data/arena-studies';

function plate(year: number) {
  const study = referenceArenaStudy(year)!;
  return renderToStaticMarkup(createElement(ArenaEngraving, {
    scene: study.scene, landmarks: study.landmarks, year,
    specimen: study.mode === 'setting', title: study.title,
  }));
}

test('early Games share a vector stadium without invented year-specific landmarks', () => {
  const first = plate(1);
  for (let year = 1; year <= 9; year++) {
    assert.equal(plate(year), first);
    assert.match(first, /class="arena-specimen"/);
    assert.match(first, /role="img" aria-label="Setting illustration: The old Capitol Arena"/);
    assert.doesNotMatch(first, /<(?:img|image|foreignObject)\b|class="arena-pin"/);
  }
});

test('documented diagrams retain their sourced landmark count in vector output', () => {
  for (const year of [10, 50, 74, 75]) {
    const study = referenceArenaStudy(year)!;
    const svg = plate(year);
    assert.match(svg, /class="arena-illustration"/);
    assert.equal((svg.match(/class="arena-pin"/g) ?? []).length, study.landmarks.length);
    assert.doesNotMatch(svg, /<(?:img|image|foreignObject)\b/);
  }
});

test('different arena settings have distinct engraving motifs', () => {
  const setting = (scene: string) => renderToStaticMarkup(createElement(ArenaEngraving, {
    scene, year: 1, landmarks: [], specimen: true, title: 'Arena setting',
  }));
  for (const [first, second] of [
    ['ice', 'cavern'], ['ice', 'mirrors'], ['wetland', 'coast'], ['flood', 'wetland'],
    ['garden', 'grassland'], ['meadow', 'grassland'], ['volcano', 'mountain'],
    ['ruins', 'industrial'], ['dark', 'wilderness'],
  ]) {
    assert.ok(setting(first) !== setting(second), `${first} and ${second} must not reuse the same drawing`);
  }
});

test('standalone SVG plates stay editable and match the live drawing source', () => {
  const directory = new URL('../../public/arena-scenes/', import.meta.url);
  const files = readdirSync(directory).filter(file => file.endsWith('.svg'));
  assert.equal(files.length, 26);
  for (const file of files) {
    const svg = readFileSync(new URL(file, directory), 'utf8');
    assert.match(svg, /xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    for (const layer of ['paper', 'registration', 'setting', 'texture']) {
      assert.ok(svg.includes(`data-layer="${layer}"`), `${file}: missing ${layer}`);
    }
    assert.doesNotMatch(svg, /<(?:img|image|foreignObject|script)\b|data:image/);
    const scene = file.replace('.svg', '');
    const year = scene.startsWith('games-') ? Number(scene.slice(6)) : undefined;
    const expected = year ? plate(year) : renderToStaticMarkup(createElement(ArenaEngraving, {
      scene, year: 1, landmarks: [], specimen: true,
      title: scene === 'stadium' ? referenceArenaStudy(1)!.title : scene,
    }));
    assert.equal(svg.replace(/>\s+</g, '><').trim(), expected, `${file}: run npx tsx scripts/export-arena-svg.ts`);
  }
});

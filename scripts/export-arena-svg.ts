import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ArenaEngraving from '../src/features/arena/ArenaEngraving';
import { referenceArenaStudy, type ArenaScene } from '../src/data/arena-studies';

const scenes: readonly ArenaScene[] = [
  'stadium', 'wilderness', 'mirrors', 'meadow', 'desert', 'flood', 'ruins',
  'woodland', 'clock', 'island', 'ice', 'wetland', 'cavern', 'volcano', 'maze',
  'mountain', 'industrial', 'grassland', 'coast', 'garden', 'dark', 'billiards',
];
const output = resolve('public/arena-scenes');
mkdirSync(output, { recursive: true });

function save(name: string, props: Parameters<typeof ArenaEngraving>[0]) {
  const svg = renderToStaticMarkup(createElement(ArenaEngraving, props));
  writeFileSync(resolve(output, `${name}.svg`), `${svg.replace(/></g, '>\n<')}\n`);
}

for (const scene of scenes) {
  save(scene, {
    scene, year: 1, landmarks: [], specimen: true,
    title: scene === 'stadium' ? referenceArenaStudy(1)!.title : scene,
  });
}
for (const year of [10, 50, 74, 75]) {
  const study = referenceArenaStudy(year)!;
  save(`games-${year}`, { ...study, specimen: false });
}
console.log(`Exported ${scenes.length} setting plates and 4 sourced diagrams to public/arena-scenes.`);

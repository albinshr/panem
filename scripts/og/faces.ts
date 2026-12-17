import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { FanChronicle } from '../../src/data/fan-chronicle/schema.ts';
import { portraitUrl } from '../../src/features/portraits/urls.ts';

export type FaceIdentity = { recordKey: string; name: string; districtId?: string; gameId?: number; age?: number };
export function makeFaces(root: string, primary: FaceIdentity[], editions: FanChronicle[], Renderer: ComponentType<FaceIdentity>) {
  const identities = [...primary];
  for (const entry of editions) {
    for (const p of entry.roster) identities.push({ recordKey: `fan:${entry.year}:${p.id}`, name: p.name, districtId: String(p.district), gameId: entry.year, age: p.age ?? undefined });
    entry.victors.forEach((name, i) => { if (!entry.roster.some(p => p.name === name)) identities.push({
      recordKey: `fan:${entry.year}:${entry.id}-victor-${i + 1}`, name, gameId: entry.year }); });
  }
  let changed = 0;
  for (const identity of identities) {
    const path = join(root, 'public', portraitUrl(identity.recordKey));
    const svg = renderToStaticMarkup(createElement(Renderer, identity));
    if (existsSync(path) && readFileSync(path, 'utf8') === svg) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, svg);
    changed++;
  }
  console.log(`faces: ${identities.length} illustrated portraits (${changed} updated)`);
}

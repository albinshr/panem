// Renders 1200x630 share cards into public/og/ for every district, Games and person.
// Data comes from src/data/api.ts, loaded through Vite so import.meta.glob works.
import { mkdirSync, readFileSync, statSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { createServer } from 'vite';
// @ts-expect-error wawoff2 ships no types
import wawoff2 from 'wawoff2';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = join(root, 'public/og');
const fontPath = join(root, 'src/assets/fonts/science-gothic-latin.woff2');
const C = { bg: '#0b0b0f', panel: '#14141c', gold: '#c9a227', goldDim: '#8a6f1c', red: '#a63a2b', text: '#e8e4da', muted: '#b5aea0', line: '#2a2a38' };

type Card = { file: string; kicker: string; title: string; subtitle: string; src: string[] };

function newestMtime(paths: string[]): number {
  return Math.max(...paths.map((p) => statSync(p).mtimeMs));
}

function h(type: string, style: Record<string, unknown>, children?: unknown) {
  return { type, props: { style, children } };
}

function cardTree({ kicker, title, subtitle }: Card) {
  const size = title.length > 22 ? 56 : title.length > 12 ? 68 : 92;
  return h('div', { boxSizing: 'border-box', width: 1200, height: 630, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '56px 80px', color: C.text, backgroundColor: C.bg, backgroundImage: `radial-gradient(circle at 85% 20%, ${C.red}55 0%, ${C.bg} 55%)`, border: `2px solid ${C.line}` }, [
    h('div', { display: 'flex', fontFamily: 'Science Gothic', fontSize: 28, letterSpacing: '0.12em', color: C.gold, textTransform: 'uppercase' }, 'Panem Archives'),
    h('div', { display: 'flex', flexDirection: 'column' }, [
      h('div', { display: 'flex', fontSize: 26, letterSpacing: '0.2em', color: C.goldDim, textTransform: 'uppercase', marginBottom: 16 }, kicker),
      h('div', { display: 'flex', fontFamily: 'Science Gothic', fontWeight: 500, fontSize: size, lineHeight: 1.05, letterSpacing: '0.12em', textTransform: 'uppercase' }, title),
      h('div', { display: 'flex', width: 160, height: 4, backgroundColor: C.gold, margin: '24px 0' }),
      h('div', { display: 'flex', fontSize: 30, color: C.muted, lineHeight: 1.35 }, subtitle),
    ]),
  ]);
}

async function main() {
  const t0 = performance.now();
  const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
  const api = await vite.ssrLoadModule('/src/data/api.ts');
  const [districts, games, people] = await Promise.all([api.listDistricts(), api.listGames(), api.listPeople()]);
  await vite.close();

  const dataDir = join(root, 'src/data');
  const scriptMtime = newestMtime([fileURLToPath(import.meta.url), fontPath]);
  const districtName = (id: string) => districts.find((d: { id: string }) => d.id === id)?.name ?? id;
  const personName = (id: string) => people.find((p: { id: string }) => p.id === id)?.name ?? id;
  const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;

  const cards: Card[] = [
    { file: 'default.png', kicker: 'A fan archive', title: 'Panem Archives', subtitle: 'Districts, Hunger Games and victors of Panem', src: [] },
    ...districts.map((d: any) => ({ file: `district/${d.id}.png`, kicker: d.region, title: d.name, subtitle: `Industry: ${d.industry}`, src: [join(dataDir, 'districts', `${d.id}.json`)] })),
    ...games.map((g: any) => ({ file: `games/${g.id}.png`, kicker: `Year ${g.year} · ${g.era}`, title: g.name, subtitle: g.victorIds.length ? `Victor: ${g.victorIds.map(personName).join(' & ')}` : 'Victor unknown', src: [join(dataDir, 'games', `${g.id}.json`)] })),
    ...people.map((p: any) => ({ file: `person/${p.id}.png`, kicker: districtName(p.districtId), title: p.name, subtitle: p.gamesWon.length ? `Victor of the ${p.gamesWon.map(ordinal).join(' & ')} Hunger Games` : 'Citizen of Panem', src: [join(dataDir, 'people', `${p.id}.json`)] })),
  ];
  // Cards that mention other records (names) depend on those files too; be conservative.
  const allData = ['districts', 'games', 'people'].flatMap((d) => readdirSync(join(dataDir, d)).map((f) => join(dataDir, d, f)));
  const dataMtime = Math.max(scriptMtime, newestMtime(allData));

  const stale = cards.filter((c) => {
    try { return statSync(join(outDir, c.file)).mtimeMs < dataMtime; } catch { return true; }
  });
  if (stale.length) {
    const font = Buffer.from(await wawoff2.decompress(readFileSync(fontPath)));
    const fonts = [{ name: 'Science Gothic', data: font, weight: 500 as const, style: 'normal' as const }];
    for (const c of stale) {
      const svg = await satori(cardTree(c) as any, { width: 1200, height: 630, fonts });
      const png = new Resvg(svg, { font: { loadSystemFonts: true, defaultFontFamily: 'Helvetica' } }).render().asPng();
      const out = join(outDir, c.file);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, png);
    }
  }
  console.log(`og: ${stale.length} rendered, ${cards.length - stale.length} up to date (${Math.round(performance.now() - t0)} ms)`);
}

main().catch((e) => { console.error(e); process.exit(1); });

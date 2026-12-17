// Renders share images for the static archive. Vite resolves the data layer's glob imports.
import { existsSync, mkdirSync, mkdtempSync, rmSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { primaryArtUrl } from '../../src/features/character-art/urls.ts';
import { makeFaces } from './faces.ts';
import { portraitUrl } from '../../src/features/portraits/urls.ts';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { createServer } from 'vite';
// @ts-expect-error wawoff2 ships no types
import wawoff2 from 'wawoff2';
import { SITE_NAME, SITE_DESCRIPTION } from '../../src/config/site.ts';
import { gameYears } from '../../src/features/game/game-register.ts';
import { gameLabel, ordinal } from '../../src/features/archive/format.ts';
import { evidenceFor, EVIDENCE_LABELS, type EvidenceRecord } from '../../src/components/evidence.ts';
import type { FanChronicle } from '../../src/data/fan-chronicle/schema.ts';
import type { District, EvidenceBasis, GameFile, Person } from '../../src/types/schema.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = join(root, 'public/og');
const displayFont = join(root, 'src/assets/fonts/science-gothic-latin.woff2');
const bodyFont = join(root, 'scripts/og/assets/source-sans-3-latin.woff2');
const seal = join(root, 'public/atlas-seal.svg');
const ink = '#18201d', brass = '#d6b777', paper = '#efe5ce', rule = '#647064';
type CharacterIdentity = { recordKey: string; name: string; districtId: string; gameId?: number; age?: number };
const artPath = (recordKey: string) => join(root, 'public', primaryArtUrl(recordKey));
type Card = { identity?: CharacterIdentity; file: string; collection: string; kicker: string; title: string; field: string; value: string };

// Put a field-specific source beside the fact rather than applying it to the whole card.
function qualified(text: string, basis: EvidenceBasis | undefined, primary: EvidenceBasis | undefined) {
  return basis && basis !== primary ? `${text} · ${EVIDENCE_LABELS[basis]}` : text;
}

function nameKicker(record: EvidenceRecord, home: string) {
  const name = evidenceFor(record, 'name');
  return name && name !== evidenceFor(record) ? `Name: ${EVIDENCE_LABELS[name]}` : home;
}

function cardsFor(districts: District[], games: GameFile[], people: Person[]): Card[] {
  const districtName = (id: string) => districts.find((d) => d.id === id)?.name ?? id;
  const personById = new Map(people.map((p) => [p.id, p]));
  return [
    { file: 'default.png', collection: 'Atlas', kicker: 'The Hunger Games', title: SITE_NAME, field: 'Fan archive', value: SITE_DESCRIPTION },
    { file: 'gaps.png', collection: 'Games', kicker: 'Hunger Games', title: 'Missing record', field: 'Coverage', value: `The archive has records for ${games.filter((g) => gameYears.includes(g.id)).length} of the first ${gameYears.length} Games.` },
    ...districts.map((d) => ({
      file: `district/${d.id}.png`, collection: qualified('Districts', evidenceFor(d), undefined),
      kicker: d.region !== 'Unknown' && !d.uncertain?.includes('region') ? d.region : 'Map of Panem',
      title: d.name, field: d.id === 'capitol' ? 'Role' : 'Industry',
      value: qualified(d.industry, evidenceFor(d, 'industry'), evidenceFor(d)),
    })),
    ...games.map((g) => {
      const primary = evidenceFor(g);
      const names = g.victorIds.map((id) => {
        const p = personById.get(id);
        const basis = g.fieldBasis?.victorIds ?? p?.fieldBasis?.gamesWon ?? evidenceFor(g, 'victorIds');
        const yearUncertain = g.uncertain?.includes('victorIds') || p?.uncertain?.includes('gamesWon');
        const nameBasis = p?.fieldBasis?.name && evidenceFor(p, 'name');
        const name = (p?.name ?? id) + (nameBasis && nameBasis !== primary && nameBasis !== basis ? ` (name: ${EVIDENCE_LABELS[nameBasis]})` : '');
        return basis === 'inference' ? `${name} (year inferred)` : qualified(name, basis, primary) + (yearUncertain ? ' (year uncertain)' : '');
      }).join(' and ');
      const quell = ['First Quarter Quell', 'Second Quarter Quell', 'Third Quarter Quell'][g.id / 25 - 1];
      const outcome = g.id === 75 ? 'The Games ended without a victor.' : 'No victor listed in this record.';
      return {
        file: `games/${g.id}.png`, collection: qualified('Games', primary, undefined), title: gameLabel(g.id),
        kicker: quell ?? 'Games record', field: !names ? 'Outcome' : g.victorIds.length === 1 ? 'Victor' : 'Victors',
        value: names || outcome,
      };
    }),
    ...people.map((p) => {
      const primary = evidenceFor(p), basis = evidenceFor(p, 'gamesWon');
      const yearUncertain = p.uncertain?.includes('gamesWon');
      const win = p.gamesWon.length ? qualified(`${p.gamesWon.map(ordinal).join(' and ')} Hunger Games`, basis, primary)
        + (yearUncertain && basis !== 'inference' ? ' (year uncertain)' : '') : undefined;
      return { identity: { recordKey: `person:${p.id}`, name: p.name, districtId: p.districtId }, file: `person/${p.id}.png`, collection: qualified('People', primary, undefined), kicker: nameKicker(p, districtName(p.districtId)), title: p.name, field: win || yearUncertain ? 'Victor' : 'Home', value: win ?? (yearUncertain ? 'Games number unknown' : districtName(p.districtId)) };
    }),
    // Tributes linked to a person share that person's page and image.
    ...games.flatMap((g) => g.tributes.filter((t) => !t.personId).map((t) => ({
      identity: { recordKey: `tribute:${t.id}`, name: t.name, districtId: t.districtId, gameId: g.id, age: t.age }, file: `tribute/${t.id}.png`, collection: qualified('Tributes', evidenceFor(t), undefined),
      kicker: nameKicker(t, districtName(t.districtId)), title: t.name, field: 'Tribute',
      value: qualified(gameLabel(g.id), evidenceFor(t, 'gameId'), evidenceFor(t)),
    }))),
  ];
}

function h(style: Record<string, unknown>, children?: unknown) {
  return { type: 'div', props: { style: { display: 'flex', boxSizing: 'border-box', ...style }, children } };
}

function cardTree(card: Card, sealUrl: string) {
  const label = { fontSize: 27, letterSpacing: 3, textTransform: 'uppercase', color: brass };
  const titleSize = card.title.length > 19 ? 64 : card.title.length > 11 ? 74 : 84;
  return h({ width: 1200, height: 630, flexDirection: 'column', backgroundColor: ink, color: paper, fontFamily: 'Source Sans 3', padding: '38px 52px 42px' }, [
    h({ justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${rule}`, paddingBottom: 20 }, [
      h({ ...label, fontFamily: 'Science Gothic', fontWeight: 500, fontSize: 24, color: paper, textTransform: 'none' }, SITE_NAME),
      h(label, card.collection),
    ]),
    h({ flexGrow: 1, alignItems: 'center', justifyContent: 'space-between' }, [
      h({ width: card.identity ? 650 : 765, flexDirection: 'column' }, [
        h({ ...label, marginBottom: 16 }, card.kicker),
        h({ fontFamily: 'Science Gothic', fontWeight: 500, textTransform: 'uppercase', fontSize: titleSize, letterSpacing: '0.08em', lineHeight: 1.06 }, card.title),
      ]),
      { type: 'img', props: { src: sealUrl, width: card.identity ? 256 : 282, height: card.identity ? 303 : 282 } },
    ]),
    h({ padding: '24px 30px', alignItems: 'center', backgroundColor: paper, color: ink, minHeight: 100 }, [
      h({ ...label, color: '#455044', fontSize: 23, paddingRight: 28, borderRight: '1px solid #a89f8b', flexShrink: 0 }, card.field),
      h({ fontSize: 35, lineHeight: 1.14, marginLeft: 28, flexShrink: 1 }, card.value),
    ]),
  ]);
}

async function main() {
  const start = performance.now();
  const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
  let cards: Card[];
  try {
    const api = await vite.ssrLoadModule('/src/data/api.ts');
    const { districts, games, people } = api.getArchiveSnapshot();
    cards = cardsFor(districts, games, people);
    const { HumanPortraitSvg } = await vite.ssrLoadModule('/src/features/portraits/HumanPortraitSvg.tsx');
    // Build-only input. Never import all 75 fan rosters into the browser entry.
    const fanDir = join(root, 'src/data/fan-chronicle');
    const editions: FanChronicle[] = readdirSync(fanDir).filter(f => /^\d{3}\.json$/.test(f)).sort()
      .map(file => JSON.parse(readFileSync(join(fanDir, file), 'utf8')));
    for (const fan of editions) {
      if (games.some((game: GameFile) => game.id === fan.year)) continue;
      cards.push({ file: `games/${fan.year}.png`, collection: 'Fan canon', kicker: 'The Hunger Games Archives Wiki',
        title: gameLabel(fan.year), field: fan.victors.length > 1 ? 'Fan victors' : 'Fan victor',
        value: fan.victors.length ? fan.victors.join(' and ') : 'No victor listed in this account.' });
    }
    makeFaces(root, cards.flatMap(c => c.identity ? [c.identity] : []), editions, HumanPortraitSvg);
    const { CharacterPlateSvg, artForKey } = await vite.ssrLoadModule('/src/features/character-art/CharacterPlateSvg.tsx');
    const plateIdentities = cards.flatMap(c => c.identity && artForKey(c.identity.recordKey) ? [c.identity] : []);
    rmSync(join(root, 'public/images/characters'), { recursive: true, force: true });
    for (const identity of plateIdentities) {
      const path = artPath(identity.recordKey);
      const xml = renderToStaticMarkup(createElement(CharacterPlateSvg, identity));
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, xml);
    }
  } finally {
    await vite.close();
  }
  const data = ['districts', 'games', 'people', 'fan-chronicle'].flatMap((dir) => {
    const path = join(root, 'src/data', dir);
    return readdirSync(path).filter((file) => file.endsWith('.json')).map((file) => join(path, file));
  });
  const inputs = [fileURLToPath(import.meta.url), displayFont, bodyFont, seal, join(root, 'src/features/archive/format.ts'), join(root, 'src/config/site.ts'), join(root, 'src/features/game/game-register.ts'), join(root, 'src/components/evidence.ts'), join(root, 'src/types/source-basis.ts'), ...data];
  const modified = Math.max(...inputs.map((file) => statSync(file).mtimeMs));
  const stale = cards.filter(({ file, identity }) => {
    try { return statSync(join(outDir, file)).mtimeMs < Math.max(modified, identity ? statSync(join(root, 'public', portraitUrl(identity.recordKey))).mtimeMs : 0); } catch { return true; }
  });
  if (stale.length) {
    const decode = async (path: string) => Buffer.from(await wawoff2.decompress(readFileSync(path)));
    const fonts = [
      { name: 'Science Gothic', data: await decode(displayFont), weight: 500 as const, style: 'normal' as const },
      { name: 'Source Sans 3', data: await decode(bodyFont), weight: 400 as const, style: 'normal' as const },
    ];
    const sealUrl = `data:image/svg+xml;base64,${readFileSync(seal).toString('base64')}`;
    // Unlike Satori’s text paths, the individual illustrations contain selectable SVG text.
    // Rasterize those with the bundled typeface, not fonts that happen to be on this machine.
    const scratch = mkdtempSync(join(tmpdir(), 'panem-og-'));
    try {
      const typefile = join(scratch, 'source-sans-3.ttf');
      writeFileSync(typefile, fonts[1].data);
      for (const card of stale) {
        let graphic = sealUrl;
        if (card.identity) {
          const family = 'Source Sans 3';
          const plate = new Resvg(readFileSync(join(root, 'public', portraitUrl(card.identity.recordKey))), { fitTo: { mode: 'width', value: 840 },
            font: { loadSystemFonts: false, fontFiles: [typefile], defaultFontFamily: family, serifFamily: family, sansSerifFamily: family, monospaceFamily: family } });
          graphic = `data:image/png;base64,${plate.render().asPng().toString('base64')}`;
        }
        const svg = await satori(cardTree(card, graphic) as Parameters<typeof satori>[0], { width: 1200, height: 630, fonts });
        const png = new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng();
        const out = join(outDir, card.file);
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, png);
      }
    } finally { rmSync(scratch, { recursive: true, force: true }); }
  }
  console.log(`og: ${stale.length} rendered, ${cards.length - stale.length} up to date (${Math.round(performance.now() - start)} ms)`);
}

main().catch((error) => { console.error(error); process.exit(1); });

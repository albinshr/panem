// Compare the generated games pages with their own year and continuity, without hydration.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse, type DefaultTreeAdapterTypes as DOM } from 'parse5';
import { fanArenaStudy, referenceArenaStudy, type ArenaStudy } from '../src/data/arena-studies.ts';
import type { GameFile, RecordSource } from '../src/types/schema.ts';
import type { FanChronicle } from '../src/data/fan-chronicle/schema.ts';

type El = DOM.Element;
const dist = resolve(process.argv[2] ?? 'dist');
const errors = new Map<string, Set<string>>();
function check(ok: unknown, message: string, context: string | number) {
  if (!ok) { if (!errors.has(message)) errors.set(message, new Set()); errors.get(message)!.add(String(context)); }
}
const attr = (el: El, name: string) => el.attrs.find(a => a.name === name)?.value;
const cls = (el: El, name: string) => attr(el, 'class')?.split(/\s+/).includes(name);
const hidden = (el: El) => ['script','style','template','noscript'].includes(el.tagName) || attr(el,'hidden') !== undefined || (el.tagName === 'details' && attr(el,'open') === undefined);
function* descendants(node: DOM.ParentNode): Generator<El> {
  for (const el of node.childNodes) if ('tagName' in el && !hidden(el)) { yield el; yield* descendants(el); }
}
const text = (n: DOM.Node): string => 'value' in n ? n.value : 'childNodes' in n && !('tagName' in n && hidden(n)) ? n.childNodes.map(text).join('') : '';
function page(route: string) { const file = join(dist, route, 'index.html'); check(existsSync(file), 'Missing SSR document', route); return existsSync(file) ? [...descendants(parse(readFileSync(file, 'utf8')))] : []; }
const read = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8'));
const counts = { referenceDiagrams: 0, referenceSettings: 0, fanDiagrams: 0, fanSettings: 0, defaultReference: 0, defaultFan: 0, nationalFallback: 0, primaryRows: 0, fanRows: 0 };
const pinned = (s: RecordSource) => { const u = new URL(s.url); u.searchParams.set('oldid', String(s.revisionId)); return u.href; };
function band(row: El) { for (let n: DOM.ParentNode | null = row; n && 'tagName' in n; n = n.parentNode) if (attr(n, 'data-band')) return n; }
type PlacementRow = { id: string; low?: number; high?: number; winner: boolean; survived?: boolean; before?: boolean };
function verifyOrder(elements: El[], expected: PlacementRow[], context: string) {
  const rendered = elements.filter(e => attr(e, 'data-tribute-id') !== undefined);
  const byId = new Map(expected.map(r => [r.id,r]));
  const seen = new Set<string>();
  const ranks: { low: number; high: number; group: El }[] = [];
  for (const el of rendered) {
    const id = attr(el, 'data-tribute-id')!, record = byId.get(id), group = band(el);
    check(record && !seen.has(id) && group, 'Unexpected, duplicated or ungrouped chronology entry', `${context}: ${id}`);
    seen.add(id);
    if (!record || !group) continue;
    const actual = attr(group, 'data-band');
    if (record.winner) check(actual === 'victor', 'Recorded victor placed in an elimination band', `${context}: ${id}`);
    else if (record.survived) check(actual === 'survivor', 'Documented survivor grouped with eliminations', `${context}: ${id}`);
    else if (record.low != null && record.high != null) {
      check(actual === 'rank', 'Known placement missing its rank band', `${context}: ${id}`);
      // Across separate rank bands, later eliminations must not appear before earlier ones.
      check(!ranks.some(r => r.group !== group && r.low <= record.high!), 'Overlapping, reversed or split rank bands', `${context}: ${id}`);
      ranks.push({low: record.low, high: record.high, group});
    } else check(actual === 'unknown' || (record.before && actual === 'before'), 'Unrecorded place promoted to a ranked finish or survivor', `${context}: ${id}`);
  }
  for (const id of byId.keys()) check(seen.has(id), 'Source roster missing from chronology', `${context}: ${id}`);
  return rendered.length;
}
function assertStudy(map: El, study: ArenaStudy) {
  const nodes = [...descendants(map)], y = study.year;
  check(attr(map, 'data-arena-year') === String(y) && attr(map, 'data-edition') === study.continuity && attr(map,'data-mode') === study.mode && attr(map,'data-scene') === study.scene, 'Arena rendered with another year, edition, mode or scene', y);
  check(text(map).includes(study.title), 'Arena title absent from reader-visible map', y);
  const links = nodes.filter(e => e.tagName === 'a').map(e => attr(e,'href'));
  check(study.sources.length && study.sources.some(s => links.includes(pinned(s))), 'Arena has no link to its actual source revision', y);
  check(nodes.some(e => e.tagName === 'button' && /panem map/i.test(text(e))), 'Arena lacks return to the national map', y);
  const pins = nodes.filter(e => cls(e,'arena-pin'));
  const usesImage = study.scene !== 'unmapped' && (study.continuity === 'fan' || study.mode !== 'diagram');
  const images = nodes.filter(e => e.tagName === 'img');
  if (usesImage) {
    const asset = `arena-scenes/${study.scene}.webp`;
    check(images.length === 1 && attr(images[0], 'src') === `/${asset}`, 'Arena scene image absent or incorrect', y);
    for (const root of ['public', dist]) {
      const path = join(root, asset);
      const bytes = existsSync(path) ? readFileSync(path) : undefined;
      check(bytes && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', 'Missing or invalid arena WebP asset', `${y}: ${path}`);
    }
  } else check(!images.length && nodes.some(e => cls(e, 'arena-illustration')), 'Documented arena engraving missing', y);
  if (study.mode === 'diagram') {
    const legend = nodes.find(e => cls(e,'arena-landmarks'));
    check(nodes.some(e => cls(e, usesImage ? 'arena-scene-image' : 'arena-illustration')) && pins.length === study.landmarks.length && pins.length > 0, 'Diagram missing its drawing or expected pins', y);
    for (const mark of study.landmarks) check(legend && text(legend).includes(mark.label), 'Missing sourced landmark in legend', `${y}: ${mark.label}`);
  } else check(!pins.length && !study.landmarks.length && nodes.some(e => cls(e, usesImage ? 'arena-scene-image' : 'arena-specimen')), 'Setting-only record incorrectly has mapped landmarks or lacks its setting plate', y);
}
const home = page('/');
check(home.some(e => attr(e,'aria-label') === 'Interactive atlas of Panem') && !home.some(e => cls(e,'arena-atlas')), 'Home must retain the national atlas', '/');
for (let year = 1; year <= 75; year++) {
  const file = `${String(year).padStart(3,'0')}.json`;
  const gamePath = join('src/data/games',file);
  const game = existsSync(gamePath) ? read<GameFile>(gamePath) : undefined;
  const fan = read<FanChronicle>(join('src/data/fan-chronicle',file));
  const reference = referenceArenaStudy(year,game), fanStudy = fanArenaStudy(year,fan);
  // Independent editorial sentinels: a bug returning undefined for every study must not pass via national fallback.
  if ([10,50,74,75].includes(year)) check(reference?.mode === 'diagram' && reference.basis === 'book', 'Missing documented book diagram', year);
  if (year <= 9) check(reference?.scene === 'stadium' && reference.mode === 'setting', 'Early shared stadium promoted to a surveyed year-specific layout', year);
  if (year === 69 || year === 73) check(reference?.mode === 'setting' && reference.basis === (year === 69 ? 'companion' : 'film'), 'Adaptation/companion setting mislabeled', year);
  if (year === 13) check(!reference && fanStudy?.mode === 'diagram' && fanStudy.title === fan.arena, 'Prison Island must be sourced only to the fan edition', year);
  if (fan.coverage === 'victor-index' || !fan.arena) check(!fanStudy, 'A fan victor index cannot establish an arena layout', year);
  if (reference) counts[reference.mode === 'diagram' ? 'referenceDiagrams' : 'referenceSettings']++;
  if (fanStudy) {
    counts[fanStudy.mode === 'diagram' ? 'fanDiagrams' : 'fanSettings']++;
    check(fan.coverage === 'edition' && fan.arena && fanStudy.continuity === 'fan' && fanStudy.basis === 'fan-story' && fanStudy.sources.some(s => pinned(s) === fan.source.url), 'Fan study unsupported by this year’s pinned fan account', year);
  }
  if (reference) check(reference.continuity === 'reference' && reference.basis !== 'fan-story' && reference.sources.some(s => new URL(s.url).hostname === 'thehungergames.fandom.com'), 'Reference study lacks reference-continuity evidence', year);
  const root = page(`/games/${year}/`), maps = root.filter(e => cls(e,'arena-atlas'));
  const national = root.some(e => attr(e,'aria-label') === 'Interactive atlas of Panem');
  const current = reference ?? fanStudy;
  if (current) {
    counts[reference ? 'defaultReference' : 'defaultFan']++;
    check(maps.length === 1 && !national, 'Available arena not the sole default map', year);
    if (maps[0]) assertStudy(maps[0],current);
  } else { counts.nationalFallback++; check(!maps.length && national && root.some(e => cls(e,'atlas-context') && /no arena layout/i.test(text(e))), 'Unknown layout must show clearly identified national fallback', year); }
  const primary = root.find(e => attr(e,'id') === 'primary-elimination-order');
  const fanSection = root.find(e => attr(e,'id') === 'fan-chronicle');
  check(fanSection && (!primary || ![...descendants(fanSection)].includes(primary)), 'Primary elimination record mixed into fan section', year);
  const placements = new Map(game?.placements.map(p => [p.tributeId,p]));
  const primaryExpected = (game?.tributes ?? []).map(t => { const p = placements.get(t.id); return {
    id: t.id, low: p?.place ?? p?.placeMin, high: p?.place ?? p?.placeMax,
    winner: !!t.personId && !!game?.victorIds.includes(t.personId), survived: /^survived\b/i.test(p?.causeOfDeath ?? ''), before: /before (?:entering )?the arena|at the reaping/i.test(p?.causeOfDeath ?? ''),
  }; });
  check(!primaryExpected.length || primary, 'Primary chronology missing', year);
  counts.primaryRows += verifyOrder(primary ? [...descendants(primary)] : [], primaryExpected, `reference ${year}`);
  const fanExpected = fan.coverage === 'victor-index' ? [] : fan.roster.map(t => ({id:t.id, low:t.placement ?? t.placementRange?.[0], high:t.placement ?? t.placementRange?.[1], winner: fan.victors.includes(t.name)}));
  counts.fanRows += verifyOrder(fanSection ? [...descendants(fanSection)] : [], fanExpected, `fan ${year}`);
  if (year === 75) check(primary && /destroyed|interrupted/i.test(text(primary)) && fanSection && /interrupted|destroyed|ended without/i.test(text(fanSection)), 'Interrupted 75th Games outcome missing', year);
}
console.log(`Arena coverage: reference ${counts.referenceDiagrams} diagrams / ${counts.referenceSettings} settings; fan ${counts.fanDiagrams} diagrams / ${counts.fanSettings} settings. SSR defaults: ${counts.defaultReference} reference, ${counts.defaultFan} fan, ${counts.nationalFallback} national fallbacks. Checked ${counts.primaryRows} reference and ${counts.fanRows} fan chronology rows.`);
for (const [error, rows] of errors) console.error(`${error} [${rows.size}]: ${[...rows].slice(0,6).join(', ')}`);
if (errors.size) process.exitCode = 1;

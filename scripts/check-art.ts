// Check the SSR output, including disclosure contents, against records rather than counting SVG tags.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { parse, parseFragment, type DefaultTreeAdapterTypes as DOM } from 'parse5';
import { characterArtFor } from '../src/data/character-art.ts';
import { castByPerson, CAST_SOURCE, PHOTO_LICENSE } from '../src/data/cast-references.ts';
import { DEFAULT_SITE_ORIGIN } from '../src/config/site.ts';
import { markPath, markSeed } from '../src/features/character-art/mark.ts';
import { primaryArtUrl } from '../src/features/character-art/urls.ts';
import type { District, GameFile, Person, Tribute } from '../src/types/schema.ts';
import type { FanChronicle } from '../src/data/fan-chronicle/schema.ts';

type El = DOM.Element;
const dist = resolve(process.argv[2] ?? 'dist');
const errors = new Map<string, Set<string>>();
function check(ok: unknown, issue: string, where: string) {
  if (ok) return;
  if (!errors.has(issue)) errors.set(issue, new Set());
  errors.get(issue)!.add(where);
}
const attr = (n: El, key: string) => n.attrs.find(a => a.name === key)?.value;
const has = (n: El, cls: string) => (attr(n, 'class') ?? '').split(/\s+/).includes(cls);
const text = (n: DOM.Node): string => 'value' in n ? n.value : 'childNodes' in n ? n.childNodes.map(text).join('') : '';
function* elements(node: DOM.ParentNode): Generator<El> {
  for (const child of node.childNodes) if ('tagName' in child) { yield child; yield* elements(child); }
}
const origin = new URL(process.env.VITE_SITE_URL || DEFAULT_SITE_ORIGIN).origin;
const blank = parseFragment('');
const docs = new Set<string>();
function documentAt(route: string) {
  const file = route === '/404.html' ? join(dist, '404.html') : join(dist, route, 'index.html');
  if (!existsSync(file)) { check(false, 'Missing record page', route); return []; }
  docs.add(route);
  const els = [...elements(parse(readFileSync(file, 'utf8'), { scriptingEnabled: false }))];
  for (const el of els) {
    const image = ['img', 'image'].includes(el.tagName);
    if (image) localImage(attr(el, el.tagName === 'img' ? 'src' : 'href') ?? '', route);
    if ((image || el.tagName === 'source') && attr(el, 'srcset')) {
      for (const candidate of attr(el, 'srcset')!.split(',')) localImage(candidate.trim().split(/\s+/)[0], route);
    }
  }
  return els;
}
function localImage(ref: string, route: string) {
  const url = URL.canParse(ref, origin + route) ? new URL(ref, origin + route) : null;
  const file = url && join(dist, decodeURIComponent(url.pathname));
  const valid = !!ref && url?.origin === origin && file && resolve(file).startsWith(dist + sep) && existsSync(file) && statSync(file).isFile() && statSync(file).size > 0;
  check(valid, 'Remote, empty or missing image', `${route} → ${ref}`);
  return valid ? file : null;
}
const hasGeometry = (els: El[]) => els.some(el => el.tagName === 'path' && /[MLCQAHVSTZ]/i.test(attr(el, 'd') ?? '') && /\d/.test(attr(el, 'd') ?? '')
  || ['polygon', 'polyline'].includes(el.tagName) && /\d/.test(attr(el, 'points') ?? '')
  || el.tagName === 'circle' && Number(attr(el, 'r')) > 0 || el.tagName === 'rect' && Number(attr(el, 'width')) > 0 && Number(attr(el, 'height')) > 0);
const keyFor = (t: Tribute) => t.personId ? `person:${t.personId}` : `tribute:${t.id}`;
const keyRoute = (k: string) => `/${k.startsWith('person:') ? 'people' : 'tributes'}/${k.split(':')[1]}/`;
// Compare the actual printed path to the stable identity key, not just its data attribute.
let primaryRows = 0, fanRows = 0, motifs = 0, fallbacks = 0;

function markIn(row: El, key: string, where: string) {
  const matches = [...elements(row)].filter(el => has(el, 'player-mark'));
  check(matches.length === 1 && attr(matches[0], 'data-art-key') === key, 'Missing, duplicated or misassigned player mark', `${where} → ${key}`);
  if (matches.length !== 1) return;
  const mark = matches[0], nodes = [mark, ...elements(mark)];
  check(mark.tagName === 'svg' && attr(mark, 'aria-hidden') === 'true' && hasGeometry(nodes), 'Mark is not a rendered decorative SVG', `${where} → ${key}`);
  check(!nodes.some(el => (attr(el, 'tabindex') != null && Number(attr(el, 'tabindex')) >= 0) || attr(el, 'focusable') === 'true' || ['a', 'button', 'input', 'select'].includes(el.tagName)), 'Decorative art adds a focus stop', `${where} → ${key}`);
  const shape = nodes.filter(n => n.tagName === 'path').map(n => attr(n, 'd')).join('|');
  check(shape === markPath(markSeed(key)), 'Printed glyph does not match its deterministic player key', `${where} → ${key}`);
  if (key.startsWith('fan:')) fanRows++; else primaryRows++;
}
function verifyLinks(rows: El[], wanted: string[], route: string) {
  // Use a multiset: a district can list the same person as a victor and as a returning tribute.
  const counts = new Map<string, number>();
  for (const key of wanted) counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const row of rows) {
    const m = /^\/(people|tributes)\/([^/]+)\/$/.exec(attr(row, 'href') ?? '');
    const key = m ? `${m[1] === 'people' ? 'person' : 'tribute'}:${m[2]}` : '';
    counts.set(key, (counts.get(key) ?? 0) - 1);
    markIn(row, key, route);
  }
  for (const [key, count] of counts) check(!count, 'Wrong number of linked record rows', `${route} → ${key} (${count} missing)`);
}

const readRecords = <T>(dir: string): T[] => readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(dir, f), 'utf8')));
const people = readRecords<Person>('src/data/people');
const games = readRecords<GameFile>('src/data/games');
const tributes = games.flatMap(g => g.tributes);
const records = [...people.map(p => ({ key: `person:${p.id}`, p })), ...tributes.filter(t => !t.personId).map(p => ({ key: keyFor(p), p }))];
const creditsFile = join(dist, 'cast-references/CREDITS.txt');
const credits = existsSync(creditsFile) ? readFileSync(creditsFile, 'utf8') : '';
for (const { key, p } of records) {
  const route = keyRoute(key), page = documentAt(route);
  const actor = key.startsWith('person:') && castByPerson[p.id];
  const photos = page.filter(n => n.tagName === 'img' && attr(n, 'src')?.includes('/cast-references/'));
  check(photos.length === (actor ? 1 : 0), 'Unexpected or missing film cast photo', route);
  if (actor && photos.length) {
    const credited = page.find(n => has(n, 'cast-reference'));
    const references = [...elements(credited ?? blank)].filter(n => n.tagName === 'a').map(n => attr(n, 'href'));
    const source = `https://commons.wikimedia.org/wiki/Special:PermanentLink/${actor.commonsRevision}`;
    check(attr(photos[0], 'src') === `/cast-references/${actor.image}` && attr(photos[0], 'alt')?.includes(actor.actor)
      && [PHOTO_LICENSE.url, CAST_SOURCE, actor.photographerUrl, source].every(url => references.includes(url))
      && [actor.image, source, PHOTO_LICENSE.url].every(line => credits.includes(line)), 'Wrong or unattributed film cast photo', route);
  }
  const figures = page.filter(n => n.tagName === 'figure' && has(n, 'character-illustration'));
  const f = figures[0];
  check(figures.length === 1 && attr(f, 'data-art-key') === key, 'Missing or misassigned dossier illustration', route);
  if (!f) continue;
  const nodes = [...elements(f)], caption = nodes.find(e => e.tagName === 'figcaption');
  const label = caption ? text(caption) : '';
  const art = characterArtFor(p.id);
  check(attr(f, 'data-art-kind') === (art ? 'illustration' : 'archive-mark'), 'Art kind does not match the source catalog', route);
  const src = primaryArtUrl(key);
  const imgs = nodes.filter(e => e.tagName === 'img' && new URL(attr(e, 'src') || '/', origin + route).href === origin + src);
  check(imgs.length === 1 && nodes.filter(e => e.tagName === 'img').length === 1, 'Dossier does not render its matching generated hero asset', `${route} → ${src}`);
  const file = localImage(src, route);
  if (file) {
    const svg = [...elements(parseFragment(readFileSync(file, 'utf8')))];
    check(svg[0]?.tagName === 'svg' && hasGeometry(svg), 'Dossier SVG has no drawing', src);
    const expectedTitle = `${p.name}: ${art?.label ?? 'archive mark'}`;
    check(svg.some(e => e.tagName === 'title' && text(e) === expectedTitle) && imgs.every(e => !!attr(e, 'alt')?.trim()), 'Hero alt or SVG identity missing or wrong', src);
    for (const el of svg) {
      // A local SVG must not itself reference a remote photo, script, font or stylesheet.
      for (const a of el.attrs) if (['href', 'src'].includes(a.name) && !a.value.startsWith('#')) localImage(a.value, `${dirname(src)}/`);
      check(!['script', 'foreignObject'].includes(el.tagName), 'Unexpected active content in generated illustration', src);
    }
    if (!art) check(svg.some(e => e.tagName === 'path' && attr(e, 'd') === markPath(markSeed(key))), 'Fallback SVG does not depict this record’s archive mark', src);
  }
  if (art) {
    const source = new URL(art.source.url); source.searchParams.set('oldid', String(art.source.revisionId));
    const cap = [...elements(caption ?? blank)];
    check(/documented motif/i.test(label) && label.includes(art.label) && label.includes(art.reason) && cap.some(e => has(e, `evidence-tag--${art.basis}`))
      && cap.some(e => e.tagName === 'a' && attr(e, 'href') === source.href), 'Documented motif missing its caption, evidence label or exact source revision', route);
    motifs++;
  } else {
    check(/archive mark/i.test(label) && !/portrait|likeness/i.test(attr(f, 'aria-label') ?? ''), 'Fallback not identified as an archive mark', route);
    fallbacks++;
  }
}
const index = documentAt('/people/').find(e => has(e, 'index-list'));
verifyLinks([...elements(index ?? blank)].filter(e => e.tagName === 'a'), records.map(r => r.key), '/people/');
for (const game of games) {
  const route = `/games/${game.id}/`;
  verifyLinks(documentAt(route).filter(e => has(e, 'file-tribute')), game.tributes.map(keyFor), route);
}
for (const d of readRecords<District>('src/data/districts')) {
  const route = `/districts/${d.id}/`;
  verifyLinks(documentAt(route).filter(e => has(e, 'victor-row')), [
    ...people.filter(p => p.districtId === d.id).map(p => `person:${p.id}`), ...tributes.filter(t => t.districtId === d.id).map(keyFor),
  ], route);
}
for (const fan of readRecords<FanChronicle>('src/data/fan-chronicle')) {
  const route = `/field-notes/${fan.year}/`, els = documentAt(route);
  const fanKey = (id: string) => `fan:${fan.year}:${id}`;
  const indexed = fan.coverage === 'victor-index';
  const roster = indexed ? [] : fan.roster;
  const facts = fan.victors.flatMap((name, i) => {
    const row = fan.roster.find(t => t.name === name);
    return !row || indexed ? [{ name, id: row?.id ?? `${fan.id}-victor-${i + 1}` }] : [];
  });
  for (const [rows, expected] of [
    [els.filter(e => e.tagName === 'th' && attr(e, 'scope') === 'row'), roster],
    [els.filter(e => has(e, 'fan-facts')).flatMap(e => [...elements(e)].filter(n => has(n, 'fan-player-name'))), facts],
  ] as const) {
    check(rows.length === expected.length, 'Wrong fan roster or victor mark count', route);
    for (const [i, row] of rows.entries()) if (expected[i]) {
      check(text(row).includes(expected[i].name), 'Fan name not beside its mark', `${route} → ${expected[i].id}`);
      markIn(row, fanKey(expected[i].id), route);
    }
  }
  check(els.filter(n => has(n, 'player-mark')).length === roster.length + facts.length, 'Extraneous fan art outside the roster or victor summary', route);
}
// Also inspect image references on pages without a character roster (including the custom 404).
function remainingPages(dir: string) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, e.name);
    if (e.isDirectory()) remainingPages(path);
    else if (e.name === 'index.html') {
      const route = '/' + relative(dist, path).split(sep).join('/').replace(/index\.html$/, '');
      if (!docs.has(route)) documentAt(route);
    }
  }
}
remainingPages(dist);
documentAt('/404.html');
if (errors.size) {
  for (const [message, contexts] of errors) console.error(`${message} [${contexts.size}]: ${[...contexts].slice(0, 4).join(', ')}`);
  process.exitCode = 1;
} else console.log(`Art audit passed on ${docs.size} pages: ${motifs} documented motifs, ${fallbacks} archive marks, ${primaryRows} primary roster/index marks and ${fanRows} fan marks.`);

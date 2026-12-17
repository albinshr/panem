// Check the SSR output, including disclosure contents, against records rather than counting SVG tags.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { parse, parseFragment, type DefaultTreeAdapterTypes as DOM } from 'parse5';
import { characterArtFor } from '../src/data/character-art.ts';
import { portraitNotesForKey } from '../src/data/portrait-notes.ts';
import { portraitUrl } from '../src/features/portraits/urls.ts';
import { createHash } from 'node:crypto';
import { DEFAULT_SITE_ORIGIN } from '../src/config/site.ts';
import { primaryArtUrl } from '../src/features/character-art/urls.ts';
import type { District, GameFile, Person, Tribute } from '../src/types/schema.ts';
import type { FanChronicle } from '../src/data/fan-chronicle/schema.ts';
import { ordinal } from '../src/features/archive/format.ts';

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
  check(!els.some(el => has(el, 'cast-reference') || attr(el, 'data-face-kind') === 'cast-photo' || el.attrs.some(a => ['href', 'src','srcset'].includes(a.name) && a.value.includes('/cast-references/'))), 'Retired cast photo or reference remains on page', route);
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
let primaryRows = 0, fanGameRows = 0, fanReaderRows = 0, motifs = 0;
const faces = new Set<string>();
const drawings = new Map<string, string>();
const parts = ['head', 'eyes', 'nose', 'mouth', 'hair'];
function checkFace(img: El, key: string, where: string) {
  const url = portraitUrl(key);
  check(attr(img, 'src') === url && Number(attr(img, 'width')) > 0 && Number(attr(img, 'height')) > 0, 'Wrong, missing or dimensionless face image', `${where} → ${key}`);
  if (faces.has(key)) return;
  faces.add(key);
  const file = localImage(url, where);
  if (!file) return;
  const svg = [...elements(parseFragment(readFileSync(file, 'utf8')))];
  check(svg[0]?.tagName === 'svg' && attr(svg[0], 'data-face-key') === key && Number(attr(svg[0], 'width')) >= 96 && Number(attr(svg[0], 'height')) >= 96, 'Portrait asset has wrong identity or no usable drawing area', url);
  const shape = createHash('sha256');
  for (const part of parts) {
    const group = svg.find(e => attr(e, 'data-face-part') === part);
    const nodes = group ? [group, ...elements(group)] : [];
    check(hasGeometry(nodes) || nodes.some(n => n.tagName === 'ellipse' && Number(attr(n, 'rx')) > 0 && Number(attr(n, 'ry')) > 0), `Portrait is missing rendered ${part} geometry`, url);
    // Ignore titles, backgrounds, data-key, SVG IDs and filename: copying the same drawing to N URLs must fail.
    for (const n of nodes) shape.update(JSON.stringify([n.tagName, n.attrs.filter(a => ['d','points','transform','x','y','x1','x2','y1','y2','width','height','cx','cy','r','rx','ry','fill','stroke'].includes(a.name)).map(a => [a.name, a.value.replace(/url\(#[^)]+\)/g, 'url(#paint)')])]));
  }
  const hash = shape.digest('hex');
  check(!drawings.has(hash), 'Two identities share the same rendered facial features', `${drawings.get(hash)} and ${key}`);
  drawings.set(hash, key);
  for (const el of svg) {
    check(!['script', 'foreignObject'].includes(el.tagName), 'Unexpected active content in face SVG', url);
    for (const a of el.attrs) if (['href', 'src'].includes(a.name) && !a.value.startsWith('#')) localImage(a.value, url);
  }
}
function ancestors(el: El) {
  const result: El[] = [];
  for (let p: DOM.ParentNode | null = el; p && 'tagName' in p; p = p.parentNode) result.push(p);
  return result;
}

const isFaceThumb = (e: El) => e.tagName === 'img' && (attr(e, 'data-art-key') !== undefined || attr(e, 'data-face-key') !== undefined);
function thumbnailIn(row: El, key: string, where: string) {
  const images = [...elements(row)].filter(isFaceThumb);
  const img = images[0], location = `${where} → ${key}`;
  check(images.length === 1 && (attr(img, 'data-art-key') ?? attr(img, 'data-face-key')) === key, 'Missing, duplicated or misassigned human thumbnail', location);
  if (!img || !key) return;
  checkFace(img, key, where);
  check(attr(img, 'aria-hidden') === 'true' && attr(img, 'alt') === '' && Number(attr(img, 'tabindex') ?? -1) < 0 && !attr(img, 'usemap'), 'Decorative face thumbnail changes player name or keyboard navigation', location);
  const title = attr(img, 'title') ?? '';
  check(/ai interpretation/i.test(title), 'Face thumbnail missing its AI interpretation label', location);
  if (key.startsWith('fan:')) {
    const id = key.split(':')[2] ?? '';
    check(!ancestors(img).some(visuallyHidden) && ancestors(img).some(e => e.tagName === 'a' && attr(e, 'href') === `/tributes/${id}/`), 'Fan player name and thumbnail are hidden or do not open their tribute card', location);
    if (where.startsWith('/games/')) fanGameRows++; else fanReaderRows++;
  } else primaryRows++;
}
function verifyLinks(rows: El[], wanted: string[], route: string) {
  // Use a multiset: a district can list the same person as a victor and as a returning tribute.
  const counts = new Map<string, number>();
  for (const key of wanted) counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const row of rows) {
    const m = /^\/(people|tributes)\/([^/]+)\/$/.exec(attr(row, 'href') ?? '');
    const key = m ? `${m[1] === 'people' ? 'person' : 'tribute'}:${m[2]}` : '';
    counts.set(key, (counts.get(key) ?? 0) - 1);
    thumbnailIn(row, key, route);
  }
  for (const [key, count] of counts) check(!count, 'Wrong number of linked record rows', `${route} → ${key} (${count} missing)`);
}

const readRecords = <T>(dir: string): T[] => readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(dir, f), 'utf8')));
const people = readRecords<Person>('src/data/people');
const games = readRecords<GameFile>('src/data/games');
const tributes = games.flatMap(g => g.tributes);
const records = [...people.map(p => ({ key: `person:${p.id}`, p })), ...tributes.filter(t => !t.personId).map(p => ({ key: keyFor(p), p }))];
for (const dir of [join(dist, 'cast-references'), 'public/cast-references']) check(!existsSync(dir), 'Retired cast-photo asset directory must not ship', dir);
for (const { key, p } of records) {
  const route = keyRoute(key), page = documentAt(route);
  const heroes = page.filter(n => has(n, 'character-face'));
  const hero = heroes[0];
  check(heroes.length === 1 && attr(hero, 'data-art-key') === key && attr(hero, 'data-face-kind') === 'illustration', 'Missing or misattributed primary face', route);
  const heroImages = [...elements(hero ?? blank)].filter(n => n.tagName === 'img');
  check(heroImages.length === 1, 'Dossier must show one primary human face', route);
  if (heroImages.length === 1) {
    const img = heroImages[0];
    checkFace(img, key, route);
    check(!ancestors(img).some(e => attr(e, 'hidden') !== undefined || attr(e, 'aria-hidden') === 'true' || (e.tagName === 'details' && attr(e, 'open') === undefined)) && !!attr(img, 'alt')?.trim(), 'Primary human face hidden, collapsed or lacks alt text', route);
    check(/ai interpretation/i.test(text(hero)) && /not an official likeness/i.test(text(hero)), 'Imagined face presented without visible context', route);
    const note = portraitNotesForKey(key);
    if (note) check(text(hero).includes(note.context) && [...elements(hero)].some(e => e.tagName === 'a' && attr(e, 'href') === `${note.source.url}?oldid=${note.source.revisionId}`), 'Sourced appearance detail lacks its exact revision or context', route);
  }
  const figures = page.filter(n => n.tagName === 'figure' && has(n, 'character-illustration'));
  const art = characterArtFor(p.id);
  if (!art) {
    check(figures.length === 0, 'Unreviewed record still renders secondary archive art', route);
    continue;
  }
  const f = figures[0];
  check(figures.length === 1 && attr(f, 'data-art-key') === key, 'Missing or misassigned dossier illustration', route);
  if (!f) continue;
  check(hero && page.indexOf(hero) < page.indexOf(f) && ancestors(f).some(e => e.tagName === 'details' && attr(e, 'open') === undefined), 'Secondary archive art must not displace the primary face', route);
  const nodes = [...elements(f)], caption = nodes.find(e => e.tagName === 'figcaption');
  const label = caption ? text(caption) : '';
  check(attr(f, 'data-art-kind') === 'illustration', 'Art kind does not match the source catalog', route);
  const src = primaryArtUrl(key);
  const imgs = nodes.filter(e => e.tagName === 'img' && new URL(attr(e, 'src') || '/', origin + route).href === origin + src);
  check(imgs.length === 1 && nodes.filter(e => e.tagName === 'img').length === 1, 'Dossier does not render its matching generated hero asset', `${route} → ${src}`);
  const file = localImage(src, route);
  if (file) {
    const svg = [...elements(parseFragment(readFileSync(file, 'utf8')))];
    check(svg[0]?.tagName === 'svg' && hasGeometry(svg), 'Dossier SVG has no drawing', src);
    const expectedTitle = `${p.name}: ${art.label}`;
    check(svg.some(e => e.tagName === 'title' && text(e) === expectedTitle) && imgs.every(e => !!attr(e, 'alt')?.trim()), 'Hero alt or SVG identity missing or wrong', src);
    for (const el of svg) {
      // A local SVG must not itself reference a remote photo, script, font or stylesheet.
      for (const a of el.attrs) if (['href', 'src'].includes(a.name) && !a.value.startsWith('#')) localImage(a.value, `${dirname(src)}/`);
      check(!['script', 'foreignObject'].includes(el.tagName), 'Unexpected active content in generated illustration', src);
    }
  }
  const source = new URL(art.source.url); source.searchParams.set('oldid', String(art.source.revisionId));
  const cap = [...elements(caption ?? blank)];
  check(/documented motif/i.test(label) && label.includes(art.label) && label.includes(art.reason) && cap.some(e => has(e, `evidence-tag--${art.basis}`))
    && cap.some(e => e.tagName === 'a' && attr(e, 'href') === source.href), 'Documented motif missing its caption, evidence label or exact source revision', route);
  motifs++;
}
const index = documentAt('/people/').find(e => has(e, 'index-list'));
verifyLinks([...elements(index ?? blank)].filter(e => e.tagName === 'a'), records.map(r => r.key), '/people/');
for (const game of games) {
  const route = `/games/${game.id}/`;
  const outsideFan = (e: El) => !ancestors(e).some(parent => attr(parent, 'id') === 'fan-chronicle');
  verifyLinks(documentAt(route).filter(e => has(e, 'file-tribute') && outsideFan(e)), game.tributes.map(keyFor), route);
}
for (const d of readRecords<District>('src/data/districts')) {
  const route = `/districts/${d.id}/`;
  verifyLinks(documentAt(route).filter(e => has(e, 'victor-row')), [
    ...people.filter(p => p.districtId === d.id).map(p => `person:${p.id}`), ...tributes.filter(t => t.districtId === d.id).map(keyFor),
  ], route);
}
// Audit the actual SSR reader, never script payloads, accessible names, or text inside closed controls.
function visuallyHidden(n: El) {
  return ['script', 'style', 'template', 'noscript'].includes(n.tagName) || attr(n, 'hidden') !== undefined
    || attr(n, 'inert') !== undefined || has(n, 'sr-only') || /(?:display:\s*none|visibility:\s*hidden)/i.test(attr(n, 'style') ?? '')
    || (['details', 'dialog'].includes(n.tagName) && attr(n, 'open') === undefined);
}
function renderedText(n: DOM.Node): string {
  if ('value' in n) return n.value;
  if (!('childNodes' in n) || ('tagName' in n && (visuallyHidden(n) || n.namespaceURI !== 'http://www.w3.org/1999/xhtml'))) return '';
  return n.childNodes.map(renderedText).join('');
}
const words = (n: El) => renderedText(n).replace(/\s+/g, ' ').trim();
const shown = (n: El) => !ancestors(n).some(e => visuallyHidden(e) || attr(e, 'aria-hidden') === 'true');
function auditFan(fan: FanChronicle, route: string, game: boolean) {
  const containers = documentAt(route).filter(e => game ? attr(e, 'id') === 'fan-chronicle' : e.tagName === 'article');
  check(containers.length === 1 && shown(containers[0]), 'Fan content missing, hidden or duplicated in static HTML', route);
  if (!containers.length) return;
  const container = containers[0];
  const els = [...elements(container)];
  const tagged = (name: string) => els.filter(e => has(e, name) && shown(e));
  check(tagged('evidence-tag--fan-story').some(e => /fan canon/i.test(words(e))), 'Visible fan continuity label missing', route);
  if (game && !has(container, 'fan-principal')) check(els.some(e => e.tagName === 'h2' && shown(e) && /fan-written history/i.test(words(e))), 'Fan-written history heading not visible on Games page', route);
  const fields = new Map<string, string>();
  for (const dl of tagged('fan-facts')) {
    let term = '';
    for (const n of dl.childNodes) if ('tagName' in n && shown(n)) {
      if (n.tagName === 'dt') term = words(n);
      if (n.tagName === 'dd') fields.set(term, words(n));
    }
  }
  const victorText = fan.victors.join(' and ') || 'No victor listed in this entry.';
  check(fields.get(fan.victors.length > 1 ? 'Victors' : 'Victor') === victorText, 'Fan victor absent or differs from the sourced year', route);
  check((fields.get('Arena') ?? null) === fan.arena, 'Fan arena absent or differs from the sourced year', route);
  const srcLinks = tagged('fan-credit').flatMap(e => [...elements(e)].filter(n => n.tagName === 'a' && shown(n) && words(n)));
  check(srcLinks.some(e => attr(e, 'href') === fan.source.url && words(e).includes(String(fan.source.revisionId))) && srcLinks.some(e => attr(e, 'href') === 'https://www.fandom.com/licensing' && /CC BY-SA/.test(words(e))), 'Fan source revision or license not visible', route);
  const anchors = els.filter(e => e.tagName === 'a' && shown(e));
  for (const section of fan.sections) check(anchors.some(e => attr(e, 'href') === section.url && words(e) === section.title), 'Fan source section link absent or hidden', `${route} → ${section.title}`);
  const fanKey = (id: string) => `fan:${fan.year}:${id}`;
  const indexed = fan.coverage === 'victor-index';
  const roster = indexed ? [] : fan.roster;
  const summary = tagged('fan-story').map(words).join(' ');
  check(indexed ? /only the wiki.s victor list/i.test(summary) : fan.summary ? summary === fan.summary.replace(/\s+/g, ' ').trim() : !summary, 'Fan summary or index-only coverage note absent or incorrect', route);
  if (indexed && fan.roster[0]) {
    check(fields.get('Home district') === `District ${fan.roster[0].district}` && (fan.roster[0].age == null || fields.get('Age') === String(fan.roster[0].age)), 'Index-only victor details missing', route);
  }
  const rows = els.filter(e => has(e, 'file-tribute') && shown(e));
  const expectedPlayers = new Map(roster.map(p => [p.id, p]));
  const remainingPlayers = new Set(expectedPlayers.keys());
  check(rows.length === roster.length, 'Fan roster not available as visible, prerendered card links', route);
  const placementText = (p: FanChronicle['roster'][number]) => p.placement != null ? ordinal(p.placement)
    : p.placementRange ? `${ordinal(p.placementRange[0])}–${ordinal(p.placementRange[1])}` : 'unplaced';
  for (const row of rows) {
    const rowId = attr(row, 'id') ?? '';
    const p = expectedPlayers.get(rowId);
    check(p && remainingPlayers.delete(rowId), 'Unknown or duplicate fan roster identity', `${route} → ${rowId}`);
    if (!p) continue;
    check(attr(row, 'href') === `/tributes/${rowId}/`, 'Fan roster row does not open its tribute card', `${route} → ${rowId}`);
    thumbnailIn(row, fanKey(rowId), route);
    const nameNode = row.childNodes.find((n): n is El => 'tagName' in n && has(n, 'file-tribute-name'));
    const expectedName = p.age == null ? p.name : `${p.name} Age ${p.age}`;
    check(nameNode && words(nameNode) === expectedName, 'Fan roster name or age differs from the source', `${route} → ${p.id}`);
    const placement = row.childNodes.filter((n): n is El => 'tagName' in n && n.tagName === 'small').map(words);
    check(placement.length === 1 && placement[0] === placementText(p), 'Fan roster placement differs from the source', `${route} → ${p.id}`);
    const section = ancestors(row).find(e => has(e, 'file-district'));
    const heading = section?.childNodes.find((n): n is El => 'tagName' in n && n.tagName === 'h3');
    const districtLink = heading && [...elements(heading)].find(e => e.tagName === 'a');
    check(heading && words(heading) === `District ${p.district}` && districtLink && attr(districtLink, 'href') === `/districts/${p.district}/`, 'Fan roster row sits under the wrong district', `${route} → ${p.id}`);
  }
  check(!remainingPlayers.size, 'Missing expected fan roster identities', `${route} → ${[...remainingPlayers].join(', ')}`);
  const factList = tagged('fan-facts')[0];
  const victorField = factList?.childNodes.find((n): n is El => 'tagName' in n && n.tagName === 'dd');
  const victorLinks = victorField ? [...elements(victorField)].filter(n => n.tagName === 'a' && shown(n) && words(n)) : [];
  const expectedVictors = fan.victors.map((name, i) => {
    const row = fan.roster.find(tribute => tribute.name === name);
    return { name, id: row?.id ?? `${fan.id}-victor-${i + 1}` };
  });
  check(victorLinks.length === expectedVictors.length, 'Wrong number of linked fan victors', route);
  for (const [i, link] of victorLinks.entries()) if (expectedVictors[i]) {
    check(words(link) === expectedVictors[i].name && attr(link, 'href') === `/tributes/${expectedVictors[i].id}/`, 'Fan victor does not open the correct tribute card', `${route} → ${expectedVictors[i].id}`);
  }
  check(els.filter(isFaceThumb).length === roster.length, 'Extraneous fan faces outside the roster', route);
  check(!roster.length || tagged('fan-portrait-note').some(n => /interpretation/i.test(words(n)) && /not sourced likenesses|not official likenesses/i.test(words(n))), 'Fan faces lack a visible interpretation label', route);
}
const fanYears = readRecords<FanChronicle>('src/data/fan-chronicle');
check(new Set(fanYears.map(f => f.year)).size === 75, 'Expected 75 distinct fan editions', 'src/data/fan-chronicle');
for (const fan of fanYears) {
  auditFan(fan, `/games/${fan.year}/`, true);
  auditFan(fan, `/field-notes/${fan.year}/`, false);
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
} else console.log(`Art audit passed on ${docs.size} pages: ${faces.size} distinct illustrated faces, ${primaryRows} primary roster/index thumbnails; the same ${fanGameRows} fan player faces on Games pages and ${fanReaderRows} on standalone readers. Secondary art: ${motifs} documented motifs.`);

// Check the SSR output, including disclosure contents, against records rather than counting SVG tags.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { parse, parseFragment, type DefaultTreeAdapterTypes as DOM } from 'parse5';
import { characterArtFor } from '../src/data/character-art.ts';
import { castPhotoFor, PHOTO_LICENSE } from '../src/data/cast-references.ts';
import { portraitNotesForKey } from '../src/data/portrait-notes.ts';
import { portraitUrl } from '../src/features/portraits/urls.ts';
import { faceImageUrl } from '../src/features/portraits/face.ts';
import { createHash } from 'node:crypto';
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
let primaryRows = 0, fanRows = 0, motifs = 0, fallbacks = 0;
const faces = new Set<string>(), photoKeys = new Set<string>();
const drawings = new Map<string, string>();
const parts = ['head', 'eyes', 'nose', 'mouth', 'hair'];
function checkFace(img: El, key: string, where: string) {
  const selected = faceImageUrl(key);
  check(attr(img, 'src') === selected && Number(attr(img, 'width')) > 0 && Number(attr(img, 'height')) > 0, 'Wrong, missing or dimensionless face image', `${where} → ${key}`);
  if (faces.has(key)) return;
  faces.add(key);
  const photo = castPhotoFor(key);
  if (photo) {
    const jpeg = localImage(selected, where);
    check(!key.startsWith('fan:') && jpeg && readFileSync(jpeg).subarray(0, 3).equals(Buffer.from([255, 216, 255])), 'Cast face not a local credited JPEG or used for a fan character', key);
    photoKeys.add(key);
  }
  const url = portraitUrl(key), file = localImage(url, where);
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
  const photo = castPhotoFor(key);
  check(photo ? title.includes(photo.actor) && title.includes(photo.photographer) && /CC BY/i.test(title) : /artist.s interpretation/i.test(title), 'Face thumbnail lacks a cast credit or interpretation label', location);
  if (key.startsWith('fan:')) {
    check(ancestors(img).some(e => e.tagName === 'a' && attr(e, 'href') === faceImageUrl(key)), 'Fan player name and thumbnail do not open their own portrait', location);
    fanRows++;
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
const creditsFile = join(dist, 'cast-references/CREDITS.txt');
const credits = existsSync(creditsFile) ? readFileSync(creditsFile, 'utf8') : '';
for (const { key, p } of records) {
  const route = keyRoute(key), page = documentAt(route);
  const actor = castPhotoFor(key);
  const heroes = page.filter(n => has(n, 'character-face'));
  const hero = heroes[0];
  check(heroes.length === 1 && attr(hero, 'data-art-key') === key && attr(hero, 'data-face-kind') === (actor ? 'cast-photo' : 'illustration'), 'Missing or misattributed primary face', route);
  const heroImages = [...elements(hero ?? blank)].filter(n => n.tagName === 'img');
  check(heroImages.length === 1, 'Dossier must show one primary human face', route);
  if (heroImages.length === 1) {
    const img = heroImages[0];
    checkFace(img, key, route);
    check(!ancestors(img).some(e => attr(e, 'hidden') !== undefined || attr(e, 'aria-hidden') === 'true' || (e.tagName === 'details' && attr(e, 'open') === undefined)) && !!attr(img, 'alt')?.trim(), 'Primary human face hidden, collapsed or lacks alt text', route);
    if (!actor) {
      check(/artist.s interpretation/i.test(text(hero)) && /not an official likeness/i.test(text(hero)), 'Imagined face presented without visible context', route);
      const note = portraitNotesForKey(key);
      if (note) check(text(hero).includes(note.context) && [...elements(hero)].some(e => e.tagName === 'a' && attr(e, 'href') === `${note.source.url}?oldid=${note.source.revisionId}`), 'Sourced appearance detail lacks its exact revision or context', route);
    }
  }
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
  check(hero && page.indexOf(hero) < page.indexOf(f) && ancestors(f).some(e => e.tagName === 'details' && attr(e, 'open') === undefined), 'Secondary archive art must not displace the primary face', route);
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
      thumbnailIn(row, fanKey(expected[i].id), route);
    }
  }
  check(els.filter(isFaceThumb).length === roster.length + facts.length, 'Extraneous fan faces outside the roster or victor summary', route);
  check(els.some(n => has(n, 'fan-portrait-note') && /interpretation/i.test(text(n)) && /not sourced likenesses|not official likenesses/i.test(text(n))), 'Fan faces lack a visible interpretation label', route);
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

// Verify the static site rather than the Vite fallback, which can mask broken links.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { SITE_NAME } from '../src/config/site.ts';
import { gameYears } from '../src/features/game/game-register.ts';

const dist = resolve('dist');
const failures = new Set<string>();
const assets = new Set<string>();
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}
const pages = files(dist).filter(p => p.endsWith('index.html'));
const titles = new Map<string, string>();
const paths = new Set(pages.map(p => '/' + relative(dist, p).replace(/index\.html$/, '')));
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  if (!html.includes(`<meta property="og:site_name" content="${SITE_NAME}"`) || !html.match(/<title\b[^>]*>([^<]*)<\/title>/)?.[1].endsWith(SITE_NAME) || /\{\{SITE_/.test(html)) failures.add(`${page}: inconsistent site identity`);
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"?#]*)(?:[?#][^"]*)?"/g)) {
    const target = decodeURIComponent(url);
    if (paths.has(target) || assets.has(target)) continue;
    if (!existsSync(join(dist, target))) failures.add(`${relative(dist, page)}: missing ${target}`);
    else assets.add(target);
  }
  const where = relative(dist, page);
  const title = html.match(/<title\b[^>]*>([^<]*)<\/title>/)?.[1] ?? '';
  if (titles.has(title)) failures.add(`${where}: title duplicates ${titles.get(title)}`);
  titles.set(title, where);
  if (!/<meta name="description" content="[^"]{20,}"/.test(html)) failures.add(`${where}: missing description`);
  if (!/<html lang="en"/.test(html)) failures.add(`${where}: missing html lang`);
  if ((html.match(/<h1\b/g) ?? []).length !== 1) failures.add(`${where}: expected exactly one h1`);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!canonical || !new URL(canonical).pathname.endsWith('/')) failures.add(`${where}: canonical missing or without trailing slash`);
  const jsonLd = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  if (!jsonLd.length) failures.add(`${where}: missing JSON-LD`);
  for (const [, json] of jsonLd) {
    try { JSON.parse(json); } catch { failures.add(`${where}: invalid JSON-LD`); }
    if (json.includes('<')) failures.add(`${where}: unescaped < in JSON-LD`);
  }
  const image = html.match(/<meta property="og:image" content="([^"]+)"/);
  if (!image || !existsSync(join(dist, new URL(image[1]).pathname))) failures.add(`${page}: missing share image`);
}
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
if (manifest.name !== SITE_NAME || manifest.short_name !== SITE_NAME) failures.add('Web manifest brand is inconsistent');
for (const icon of manifest.icons) if (!existsSync(join(dist, icon.src))) failures.add(`Missing manifest icon: ${icon.src}`);
for (const year of gameYears) if (!paths.has(`/games/${year}/`)) failures.add(`Missing year ${year}`);
if (failures.size) throw new Error([...failures].join('\n'));
console.log(`Checked site identity, titles, descriptions, canonicals, JSON-LD, h1, internal links and share images on ${pages.length} pages.`);

// Verify the static site rather than the Vite fallback, which can mask broken links.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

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
const paths = new Set(pages.map(p => '/' + relative(dist, p).replace(/index\.html$/, '')));
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"?#]*)(?:[?#][^"]*)?"/g)) {
    const target = decodeURIComponent(url);
    if (paths.has(target) || assets.has(target)) continue;
    if (!existsSync(join(dist, target))) failures.add(`${relative(dist, page)}: missing ${target}`);
    else assets.add(target);
  }
  const image = html.match(/<meta property="og:image" content="([^"]+)"/);
  if (!image || !existsSync(join(dist, new URL(image[1]).pathname))) failures.add(`${page}: missing share image`);
}
for (let year = 1; year <= 75; year++) if (!paths.has(`/games/${year}/`)) failures.add(`Missing year ${year}`);
if (failures.size) throw new Error([...failures].join('\n'));
console.log(`Checked internal links and share images on ${pages.length} pages.`);

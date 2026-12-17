import { gzipSync } from 'node:zlib';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(import.meta.dirname, '..', 'dist');
const assets = join(dist, 'assets');
const gzipSize = (path: string) => gzipSync(readFileSync(path)).length;
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const mainSrc = html.match(/<script\b[^>]*type="module"[^>]*src="\/assets\/(index-[^"]+\.js)"/)?.[1];
if (!mainSrc) throw new Error('performance budget: could not find the main index script in dist/index.html');
const archiveName = readdirSync(assets).find((name) => /^archive-.+\.json$/.test(name));
if (!archiveName) throw new Error('performance budget: could not find the archive JSON asset');

const limits = [
  { label: 'main JS chunk', path: join(assets, mainSrc), limit: 40 * 1024 },
  { label: 'archive JSON', path: join(assets, archiveName), limit: 30 * 1024 },
];
const failures: string[] = [];
for (const item of limits) {
  const size = gzipSize(item.path);
  console.log(`${item.label}: ${size} bytes gzipped (budget ${item.limit})`);
  if (size > item.limit) failures.push(`${item.label} is ${size - item.limit} bytes over budget`);
}
if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}

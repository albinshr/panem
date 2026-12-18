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

const initialScripts = [...new Set(
  [...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)].map((match) => match[1]),
)];
if (!initialScripts.includes(mainSrc)) throw new Error('performance budget: initial script list does not include the main chunk');
const initialSize = initialScripts.reduce((sum, name) => sum + gzipSize(join(assets, name)), 0);
const initialLimit = 130 * 1024;
console.log(`initial JavaScript: ${initialSize} bytes gzipped across ${initialScripts.length} files (budget ${initialLimit})`);

const limits = [
  { label: 'main JS chunk', path: join(assets, mainSrc), limit: 40 * 1024 },
  { label: 'archive JSON', path: join(assets, archiveName), limit: 30 * 1024 },
];
const failures: string[] = [];
if (initialSize > initialLimit) failures.push(`initial JavaScript is ${initialSize - initialLimit} bytes over budget`);
for (const item of limits) {
  const size = gzipSize(item.path);
  console.log(`${item.label}: ${size} bytes gzipped (budget ${item.limit})`);
  if (size > item.limit) failures.push(`${item.label} is ${size - item.limit} bytes over budget`);
}
for (const name of readdirSync(assets).filter((file) => /^(record|index)-panels-.+\.js$/.test(file)).sort()) {
  console.log(`deferred ${name.replace(/-[^-]+\.js$/, '')}: ${gzipSize(join(assets, name))} bytes gzipped`);
}
if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}

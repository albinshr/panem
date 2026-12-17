import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DEFAULT_SITE_ORIGIN } from '../src/config/site.ts';
import { machineIndexSchema } from './machine-guide.ts';

const root = resolve('.');
const dist = resolve('dist');
const origin = new URL(process.env.VITE_SITE_URL || DEFAULT_SITE_ORIGIN).origin;
const failures: string[] = [];
const check = (ok: unknown, message: string) => { if (!ok) failures.push(message); };

const indexPath = join(dist, 'archive-index.json');
const llmsPath = join(dist, 'llms.txt');
check(existsSync(llmsPath), 'missing /llms.txt');
check(existsSync(indexPath), 'missing /archive-index.json');
if (!existsSync(indexPath) || !existsSync(llmsPath)) throw new Error(failures.join('\n'));

const indexJson = readFileSync(indexPath, 'utf8');
const llms = readFileSync(llmsPath, 'utf8');
let index: ReturnType<typeof machineIndexSchema.parse>;
try {
  index = machineIndexSchema.parse(JSON.parse(indexJson));
} catch (error) {
  throw new Error(`archive-index.json does not match schema version 1: ${error instanceof Error ? error.message : String(error)}`);
}

check(index.site.url === `${origin}/`, 'archive index canonical site URL does not match build origin');
check(index.records.every((record) => record.url.startsWith(`${origin}/`)), 'record links must use canonical production URLs');
check(index.resources.recordSummaries.every((resource) => resource.url.startsWith(`${origin}/archive-summaries/`)), 'summary resources must use canonical production URLs');
check(index.routeCounts.records === index.records.length, 'routeCounts.records does not match record link count');
check(Object.values(index.routeCounts.byType).reduce((sum, count) => sum + count, 0) === index.records.length, 'per-type route counts do not add up to the record count');
const htmlFiles = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  if (entry.isDirectory()) return htmlFiles(path);
  return entry.isFile() && entry.name.endsWith('.html') ? [path] : [];
});
const routeDocuments = htmlFiles(dist).filter((path) => path !== join(dist, '404.html'));
const indexableDocuments = routeDocuments.filter((path) => {
  const robots = /<meta\s+name="robots"\s+content="([^"]*)"/.exec(readFileSync(path, 'utf8'))?.[1] ?? '';
  return !robots.split(',').map((part) => part.trim()).includes('noindex');
});
check(index.routeCounts.documents === routeDocuments.length, `routeCounts.documents is ${index.routeCounts.documents}, but dist has ${routeDocuments.length} route documents`);
check(index.routeCounts.indexableDocuments === indexableDocuments.length, `routeCounts.indexableDocuments is ${index.routeCounts.indexableDocuments}, but dist has ${indexableDocuments.length} indexable documents`);
check(index.payloadTiers.some((tier) => tier.id === 'archive-index' && tier.status === 'stable'), 'archive-index tier is not stable');
check(index.payloadTiers.some((tier) => tier.id === 'record-summary' && tier.status === 'stable'), 'record-summary tier is not stable');
check(index.payloadTiers.some((tier) => tier.id === 'record-detail' && tier.status !== 'stable'), 'record-detail tier must be marked not stable');
check(index.payloadTiers.some((tier) => tier.id === 'bulk-export' && tier.status === 'unavailable'), 'bulk-export tier must be marked unavailable');
check(!/(?:^|["'(])src\/|(?:^|["'(])dist\/|\/Users\//.test(indexJson), 'archive index exposes local authoring or build paths');
for (const label of ['Book canon', 'Adaptation', 'Inference', 'Fan theory', 'Fan-written']) {
  check(indexJson.includes(label) && llms.includes(label), `machine guide missing evidence label: ${label}`);
}
for (const text of ['Payload tiers', 'Licensing and attribution', 'Rate expectations', 'runtime archive query API']) {
  check(llms.includes(text), `llms.txt missing ${text}`);
}

for (const resource of index.resources.recordSummaries) {
  const path = new URL(resource.url).pathname;
  check(existsSync(join(dist, path)), `missing summary shard ${path}`);
  if (!existsSync(join(dist, path))) continue;
  const shard = JSON.parse(readFileSync(join(dist, path), 'utf8'));
  check(shard.schemaVersion === 1 && shard.count === resource.count && Array.isArray(shard.summaries) && shard.summaries.length === resource.count, `summary shard ${path} count or schema is wrong`);
}

const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
for (const path of ['/llms.txt', '/archive-index.json', '/archive-summaries/']) {
  check(!sitemap.includes(path), `${path} must stay out of the search sitemap`);
}
const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
check(!/^disallow:\s*\/(?:llms\.txt|archive-index\.json|archive-summaries\/)/im.test(robots), 'robots.txt must not block machine guide files');

const headers = readFileSync(join(dist, '_headers'), 'utf8');
const headerBlock = (path: string) => {
  const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\n)${escaped}\\n((?:  [^\\n]+\\n?)*)`).exec(headers)?.[1] ?? '';
};
for (const path of ['/llms.txt', '/archive-index.json', '/archive-summaries/*']) {
  check(headerBlock(path).includes('X-Robots-Tag: noindex'), `${path} missing noindex header`);
}

async function httpSmoke() {
  const port = 20000 + (process.pid % 10000);
  const vite = join(root, 'node_modules/vite/bin/vite.js');
  const server = spawn(process.execPath, [vite, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  server.stderr.on('data', (chunk) => { stderr += chunk; });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 50 && !ready; attempt += 1) {
      if (server.exitCode != null) throw new Error(`vite preview exited: ${stderr}`);
      try {
        const response = await fetch(`http://127.0.0.1:${port}/llms.txt`);
        ready = response.status === 200;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    check(ready, 'local static server did not return /llms.txt');
    if (!ready) return;
    const firstSummary = index.resources.recordSummaries[0];
    for (const [path, expectedType] of [
      ['/llms.txt', 'text/plain'],
      ['/archive-index.json', 'application/json'],
      [new URL(firstSummary.url).pathname, 'application/json'],
    ] as const) {
      const response = await fetch(`http://127.0.0.1:${port}${path}`);
      check(response.status === 200, `${path} returned HTTP ${response.status}`);
      check(response.headers.get('content-type')?.includes(expectedType), `${path} content type is ${response.headers.get('content-type')}, expected ${expectedType}`);
    }
  } finally {
    server.kill();
  }
}

await httpSmoke();
if (failures.length) throw new Error(failures.join('\n'));
console.log(`Machine guide audit passed: /llms.txt, archive index, ${index.resources.recordSummaries.length} summary shards, ${index.records.length} canonical record links.`);

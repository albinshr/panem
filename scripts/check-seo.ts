// Audit the deployable artifact, without running the generator, hydrating React or using the sitemap as a crawl seed.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { parse, parseFragment, type DefaultTreeAdapterTypes as DOM } from 'parse5';
import { DEFAULT_SITE_ORIGIN } from '../src/config/site.ts';

const dist = resolve(process.argv[2] || 'dist');
const origin = new URL(process.env.VITE_SITE_URL || DEFAULT_SITE_ORIGIN).origin;
const preview = process.env.SEO_NOINDEX === '1';
const errors = new Map<string, Set<string>>();
function check(ok: unknown, issue: string, route: string) {
  if (ok) return;
  if (!errors.has(issue)) errors.set(issue, new Set());
  errors.get(issue)!.add(route);
}
const read = (name: string) => readFileSync(join(dist, name), 'utf8');
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]);
}
function* elements(parent: DOM.ParentNode): Generator<DOM.Element> {
  for (const el of parent.childNodes) if ('tagName' in el && el.namespaceURI === 'http://www.w3.org/1999/xhtml') {
    yield el;
    // Template content, comments, JS strings and SVG geometry are not HTML links.
    yield* elements(el);
  }
}
const attr = (el: DOM.Element, key: string) => el.attrs.find(a => a.name === key)?.value ?? '';
const text = (node: DOM.Node): string => 'value' in node ? node.value : 'childNodes' in node ? node.childNodes.map(text).join('') : '';
const rel = (el: DOM.Element) => attr(el, 'rel').toLowerCase().split(/\s+/);
const clean = (value: string) => value.replace(/\s+/g, ' ').trim();
const nonempty = (value: unknown) => typeof value === 'string' && !!clean(value);
const abs = (value: string, base?: string) => { try { return new URL(value, base); } catch { return null; } };
const routeOf = (url: URL) => url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
type Node = Record<string, unknown>;
const object = (v: unknown): v is Node => !!v && typeof v === 'object' && !Array.isArray(v);
const id = (value: unknown) => typeof value === 'string' ? value : object(value) ? value['@id'] : null;
const hasType = (node: Node, type: string) => [node['@type']].flat().includes(type);
const indexed = new Map<string, { title: string; description: string }>();
const edges = new Map<string, Set<string>>();
const siteId = `${origin}/#website`;
let siteDefined = false;

for (const path of files(dist).filter(p => p.endsWith(`${sep}index.html`) || p === join(dist, '404.html'))) {
  const route = '/' + relative(dist, path).split(sep).join('/').replace(/index\.html$/, '');
  const url = origin + route;
  const dom = parse(readFileSync(path, 'utf8'), { scriptingEnabled: false });
  const all = [...elements(dom)];
  const head = [...elements(all.find(e => e.tagName === 'head')!)];
  const metas = (key: string) => head.filter(e => e.tagName === 'meta' && [attr(e, 'name'), attr(e, 'property')].includes(key)).map(e => clean(attr(e, 'content')));
  const single = (values: string[], label: string) => { check(values.length === 1 && nonempty(values[0]), `Expected one nonempty ${label}`, route); return values[0] ?? ''; };
  const title = single(head.filter(e => e.tagName === 'title').map(e => clean(text(e))), 'document title');
  const canonical = head.filter(e => e.tagName === 'link' && rel(e).includes('canonical')).map(e => attr(e, 'href'));
  const directives = [...metas('robots'), ...metas('googlebot')].join(',').toLowerCase().split(/[\s,]+/);
  const excluded = directives.includes('noindex') || directives.includes('none');
  const h1s = all.filter(e => e.tagName === 'h1');
  check(h1s.length === 1 && nonempty(text(h1s[0]) || attr(h1s[0], 'aria-label')), 'Expected a single meaningful prerendered H1', route);
  if (route === '/') check(/hunger games map/i.test(title) && /hunger games map/i.test(text(h1s[0])), 'Homepage title and H1 must match the Hunger Games map search intent', route);
  if (route === '/404.html') {
    check(excluded && !canonical.length && /not found|404/i.test(title) && all.some(e => e.tagName === 'a' && attr(e, 'href') === '/'), '404 must be a noindex error document with a way home and no canonical', route);
    continue;
  }
  if (preview || route === '/search/') check(excluded, 'Expected noindex', route);
  const primary = url;
  check(canonical.length === 1 && canonical[0] === primary, 'Wrong, missing or duplicate canonical', route);
  const description = single(metas('description'), 'meta description');
  for (const network of ['og', 'twitter']) {
    const image = abs(single(metas(`${network}:image`), `${network}:image`));
    check(image?.origin === origin && existsSync(join(dist, image.pathname)), `${network} image must be an absolute same-origin asset in dist`, route);
    single(metas(`${network}:image:alt`), `${network}:image:alt`);
    check(single(metas(`${network}:title`), `${network}:title`) === title && single(metas(`${network}:description`), `${network}:description`) === description, `${network} and HTML title/description disagree`, route);
  }
  check(!excluded || !directives.includes('index'), 'Conflicting index and noindex directives', route);
  if (!excluded) indexed.set(route, { title, description });
  const links = new Set<string>();
  if (!directives.some(d => d === 'nofollow' || d === 'none')) for (const e of all) {
    if (e.tagName !== 'a' || rel(e).includes('nofollow')) continue;
    const href = attr(e, 'href').trim();
    const target = href && !href.startsWith('#') && abs(href, url);
    if (target && target.origin === origin) links.add(routeOf(target));
  }
  edges.set(route, links);

  const scripts = head.filter(e => e.tagName === 'script' && attr(e, 'type') === 'application/ld+json');
  if (excluded && !scripts.length) continue;
  const nodes: Node[] = [];
  for (const script of scripts) {
    try {
      const graph = JSON.parse(text(script));
      check(graph['@context'] === 'https://schema.org', 'Unexpected JSON-LD context', route);
      nodes.push(...(Array.isArray(graph['@graph']) ? graph['@graph'] : [graph]).filter(object));
    } catch { check(false, 'Invalid JSON-LD', route); }
  }
  const ids = nodes.map(n => n['@id']);
  check(ids.every(i => typeof i === 'string' && abs(i)?.origin === origin) && new Set(ids).size === ids.length, 'Missing, duplicate or off-origin JSON-LD @id', route);
  const websites = nodes.filter(n => hasType(n, 'WebSite'));
  for (const w of websites) {
    check(w['@id'] === siteId && w.url === origin + '/', 'Wrong WebSite identity', route);
    if (route === '/' && w['@id'] === siteId) siteDefined = true;
  }
  const pages = nodes.filter(n => hasType(n, 'WebPage') || hasType(n, 'CollectionPage'));
  const page = pages[0];
  check(pages.length === 1 && page.url === primary && page['@id'] === `${primary}#webpage` && id(page.isPartOf) === siteId, 'Missing or disconnected JSON-LD page identity', route);
  if (route !== '/') {
    const crumbs = nodes.filter(n => hasType(n, 'BreadcrumbList'));
    const list = crumbs[0];
    const items = Array.isArray(list?.itemListElement) ? list.itemListElement : [];
    check(crumbs.length === 1 && list['@id'] === `${primary}#breadcrumb` && id(page?.breadcrumb) === list['@id'], 'Unlinked or missing BreadcrumbList', route);
    const [, section, record] = route.split('/');
    if (record) check(id(items.at(-2)?.item) === `${origin}/${section === 'tributes' ? 'people' : section}/`, 'Record breadcrumb missing its parent index', route);
    check(items.length >= 2 && items.every((v, i) => object(v) && hasType(v, 'ListItem') && v.position === i + 1 && nonempty(v.name) && typeof id(v.item) === 'string' && abs(String(id(v.item)))?.origin === origin)
      && id(items[0]?.item) === origin + '/' && id(items.at(-1)?.item) === primary, 'Invalid breadcrumb names, positions or destination URLs', route);
  }
}

check(edges.has('/') && existsSync(join(dist, '404.html')), 'Missing home or 404 output', 'dist');
for (let year = 1; year <= 75; year++) for (const section of ['games', 'field-notes']) {
  const route = `/${section}/${year}/`;
  check(edges.has(route), 'Missing annual record', route);
}
for (const route of ['/search/', '/games/2/', '/field-notes/26/']) {
  check(edges.has(route) && !indexed.has(route), 'Missing utility or intentionally thin noindex route', route);
}
if (!preview) {
  check(siteDefined, 'Home must define the shared WebSite @id', '/');
  for (const required of ['/', '/about/', '/timeline/', '/field-notes/', '/field-notes/1/', '/districts/', '/games/', '/people/', '/games/74/', '/districts/12/', '/people/katniss-everdeen/']) check(indexed.has(required), 'Core route unexpectedly absent or noindex', required);
}
if (existsSync(join(dist, '_redirects'))) {
  for (const line of read('_redirects').split(/\r?\n/)) {
    const source = line.trim().split(/\s+/)[0];
    if (source?.startsWith('/')) {
      const redirected = routeOf(new URL(source, origin));
      check(!indexed.has(redirected), 'Indexable route redirected', redirected);
    }
  }
}
for (const key of ['title', 'description'] as const) {
  const seen = new Map<string, string>();
  for (const [route, fields] of indexed) {
    const value = fields[key].toLowerCase();
    if (seen.has(value)) check(false, `Duplicate ${key} on indexable routes`, `${seen.get(value)} and ${route}`);
    else seen.set(value, route);
  }
}
// Deliberately start at the homepage, not at index files or sitemap locs.
const reached = new Set<string>(), queue = ['/'];
while (queue.length) {
  const here = queue.pop()!;
  if (reached.has(here) || !edges.has(here)) continue;
  reached.add(here);
  for (const next of edges.get(here)!) if (!reached.has(next)) queue.push(next);
}
for (const route of indexed.keys()) check(reached.has(route), 'Orphan indexable page (no path of HTML anchors from /)', route);

const sitemap = [...elements(parseFragment(read('sitemap.xml'), { sourceCodeLocationInfo: true }))];
const root = sitemap[0];
check(root?.tagName === 'urlset' && attr(root, 'xmlns') === 'http://www.sitemaps.org/schemas/sitemap/0.9', 'Invalid sitemap root', 'sitemap.xml');
// parse5 recovers missing XML end tags; require the actual start/end tags and hierarchy for this simple URL sitemap.
check(sitemap.every(e => e.sourceCodeLocation?.endTag && (e === root || (e.tagName === 'url' ? e.parentNode === root : e.parentNode?.nodeName === 'url'))), 'Malformed sitemap structure or unclosed element', 'sitemap.xml');
const locations = new Set<string>();
for (const el of sitemap.filter(e => e.tagName === 'url')) {
  const loc = [...elements(el)].filter(e => e.tagName === 'loc');
  const value = clean(loc.length ? text(loc[0]) : '');
  const route = abs(value)?.pathname;
  check(loc.length === 1 && !!route && value === origin + route && indexed.has(route) && !locations.has(value), 'Duplicate, noncanonical, noindex or unknown sitemap URL', value);
  locations.add(value);
}
for (const route of indexed.keys()) check(locations.has(origin + route), 'Indexable canonical absent from sitemap', route);
const robots = read('robots.txt').split(/\r?\n/).map(l => l.split('#')[0].trim()).filter(Boolean);
check(robots.some(l => /^user-agent:\s*\*$/i.test(l)), 'robots.txt must address all crawlers', 'robots.txt');
// Pages must remain crawlable even on a noindex preview: blocking the request hides the noindex tag.
check(robots.some(l => /^allow:\s*\/$/i.test(l)) && !robots.some(l => /^disallow:\s*\S/i.test(l)), 'Unexpected crawler restriction (this public archive allows crawling)', 'robots.txt');
const hints = robots.filter(l => /^sitemap:/i.test(l)).map(l => l.replace(/^sitemap:\s*/i, ''));
check(preview ? !hints.length : hints.length === 1 && hints[0] === `${origin}/sitemap.xml`, 'Unexpected or missing robots.txt sitemap directive', 'robots.txt');
console.log(`${edges.size} route documents; ${indexed.size} indexable; ${locations.size} sitemap URLs; ${reached.size} reachable by static anchors from /.`);
if (errors.size) {
  for (const [issue, routes] of errors) console.error(`${issue} [${routes.size}]: ${[...routes].slice(0, 5).join(', ')}${routes.size > 5 ? ', …' : ''}`);
  process.exitCode = 1;
} else console.log('SEO output audit passed.');

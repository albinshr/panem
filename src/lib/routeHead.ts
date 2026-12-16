import { pageHeadUrl, type PageHeadPayload } from '../config/seo';

/** The SSR head is authoritative, including without JS. Only soft navigation needs a fetch. */
export const ROUTE_CHANGE = 'panem:route-change';
const pathKey = (path: string) => path.replace(/\/+$/, '') || '/';

export function watchRouteHead(initialPath: string) {
  let applied = pathKey(initialPath);
  const cache = new Map<string, string>();
  let pending: AbortController | undefined;
  async function sync() {
    pending?.abort();
    const path = pathKey(location.pathname);
    if (path === applied) return;
    const controller = new AbortController();
    pending = controller;
    try {
      let html = cache.get(path);
      if (!html) {
        const res = await fetch(pageHeadUrl(path), { signal: controller.signal });
        if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) throw new Error('Unavailable page head');
        const payload: PageHeadPayload = await res.json();
        html = payload.head;
        if (typeof html !== 'string') throw new Error('Invalid page head');
      }
      if (controller.signal.aborted || path !== pathKey(location.pathname)) return;
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      const nodes = Array.from(parsed.head.querySelectorAll('[data-route-head]')).filter(node =>
        node.matches('title, meta[name], meta[property], link[rel="canonical"], script[type="application/ld+json"]'));
      if (!nodes.some(node => node.tagName === 'TITLE') || !nodes.some(node => node.matches('link[rel="canonical"]'))) throw new Error('Incomplete page head');
      document.head.querySelectorAll('[data-route-head]').forEach(node => node.remove());
      document.head.append(...nodes.map(node => document.importNode(node, true)));
      cache.set(path, html);
      applied = path;
    } catch {
      if (controller.signal.aborted || path !== pathKey(location.pathname)) return;
      // If the sidecar is unavailable, do not attribute the previous record to this URL.
      // A regular visit still serves the complete, authoritative prerendered head.
      document.head.querySelectorAll('[data-route-head]').forEach(node => node.remove());
      document.title = document.querySelector('#panel-heading')?.textContent || location.hostname;
      document.querySelector('title')?.setAttribute('data-route-head', '');
      applied = '';
    }
  }
  window.addEventListener(ROUTE_CHANGE, sync);
  window.addEventListener('popstate', sync);
  void sync();
}

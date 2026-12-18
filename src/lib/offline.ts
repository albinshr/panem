import { ROUTE_CHANGE } from './routeHead';

function assetResources(): string[] {
  const prefix = `${location.origin}/assets/`;
  return performance.getEntriesByType('resource')
    .map((entry) => entry.name)
    .filter((name) => name.startsWith(prefix));
}

export function registerOfflineArchive() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  const notify = (includeAssets = false) => {
    const controller = navigator.serviceWorker.controller;
    if (!controller) return;
    controller.postMessage({
      type: 'panem-cache-visit',
      path: location.pathname,
      assets: includeAssets ? assetResources() : [],
    });
  };

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(() => notify(true))
      .catch(() => { /* Offline support is optional. */ });
  }, { once: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => notify(true));
  window.addEventListener(ROUTE_CHANGE, () => notify());
  window.addEventListener('popstate', () => notify());
}

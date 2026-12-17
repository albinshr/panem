import { fanTributeYearFromId } from '../../data/fan-chronicle/ids';

export type ArchiveSelection =
  | { type: 'district'; id: string }
  | { type: 'game'; id: number }
  | { type: 'person'; id: string }
  | { type: 'tribute'; id: string }
  | { type: 'fan-tribute'; id: string };

export function selectionKey(selection: ArchiveSelection): string {
  return `${selection.type}:${selection.id}`;
}

export function selectionToHash(selection: ArchiveSelection | null): string {
  if (!selection) return '';
  return `#/${selection.type}/${encodeURIComponent(String(selection.id))}`;
}

export function selectionFromHash(hash: string): ArchiveSelection | null {
  const [type, rawId] = hash.replace(/^#\/?/, '').split('/');
  let id: string;
  try {
    id = decodeURIComponent(rawId ?? '');
  } catch {
    return null;
  }
  if (!id) return null;

  if (type === 'district') return { type, id };
  if (type === 'person') return { type, id };
  if (type === 'fan-tribute' && fanTributeYearFromId(id) != null) return { type, id };
  if (type === 'tribute') return fanTributeYearFromId(id) != null ? { type: 'fan-tribute', id } : { type, id };
  if (type === 'game') {
    const gameId = Number(id);
    if (Number.isInteger(gameId) && gameId > 0) return { type, id: gameId };
  }
  return null;
}

export function selectionFromKey(key: string): ArchiveSelection | null {
  const separator = key.indexOf(':');
  if (separator <= 0) return null;
  const type = key.slice(0, separator);
  const id = key.slice(separator + 1);
  if (!id || !['district', 'game', 'person', 'tribute', 'fan-tribute'].includes(type)) return null;
  return selectionFromHash(`#/${type}/${encodeURIComponent(id)}`);
}

export function sameSelection(a: ArchiveSelection | null, b: ArchiveSelection | null): boolean {
  if (!a || !b) return a === b;
  return a.type === b.type && String(a.id) === String(b.id);
}

const pathSegment = { district: 'districts', game: 'games', person: 'people', tribute: 'tributes', 'fan-tribute': 'tributes' } as const;

export function selectionToPath(selection: ArchiveSelection | null): string {
  if (!selection) return '/';
  return `/${pathSegment[selection.type]}/${encodeURIComponent(String(selection.id))}/`;
}

export function selectionFromPath(pathname: string): ArchiveSelection | null {
  const [segment, rawId, extra] = pathname.replace(/^\/+|\/+$/g, '').split('/');
  if (extra !== undefined) return null;
  const type = (Object.keys(pathSegment) as ArchiveSelection['type'][]).find(
    (key) => pathSegment[key] === segment,
  );
  return type && rawId ? selectionFromHash(`#/${type}/${rawId}`) : null;
}

export type IndexPath = 'search' | 'timeline' | 'districts' | 'games' | 'people' | 'field-notes' | 'reading-room' | 'arena' | 'reaping' | 'about';

export function indexFromPath(pathname: string): IndexPath | null {
  const path = pathname.replace(/^\/+|\/+$/g, '');
  return path === 'search' || path === 'timeline' || path === 'districts' || path === 'games' || path === 'people' || path === 'field-notes' || path === 'reading-room' || path === 'arena' || path === 'reaping' || path === 'about' ? path : null;
}

// Lets components outside App's tree (e.g. breadcrumbs) navigate in-app.
export function navigateTo(path: string): void {
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

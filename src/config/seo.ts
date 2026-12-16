/** Page-specific tags from the static build; no document body or app scripts. */
export type PageHeadPayload = { head: string };

export function pageHeadUrl(pathname: string): string {
  const path = pathname.replace(/\/$/, '');
  if (path && !/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(path)) throw new Error(`Invalid archive path: ${pathname}`);
  return `/_meta${path || '/index'}.json`;
}

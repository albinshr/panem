// Pure wikitext parsing helpers — no network, unit-testable.

export interface WikiLink {
  target: string;
  text: string | null;
}

const CANON_TITLES = [
  'the hunger games',
  'catching fire',
  'mockingjay',
  'ballad of songbirds',
  'sunrise on the reaping',
];

export function stripRefs(text: string): string {
  return text
    .replace(/<ref\b[^>]*\/>/gi, '')
    .replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, '');
}

// Find the first {{Games or {{Quell template and return its full balanced text.
export function findInfobox(wikitext: string): string | null {
  const gamesIdx = wikitext.indexOf('{{Games');
  const quellIdx = wikitext.indexOf('{{Quell');
  let start = -1;
  if (gamesIdx === -1) start = quellIdx;
  else if (quellIdx === -1) start = gamesIdx;
  else start = Math.min(gamesIdx, quellIdx);
  if (start === -1) return null;

  let depth = 0;
  let braceDepth = 0;
  for (let i = start; i < wikitext.length - 1; i++) {
    const two = wikitext.slice(i, i + 2);
    if (two === '{{') {
      depth++;
      i++;
    } else if (two === '}}') {
      depth--;
      i++;
      if (depth === 0 && braceDepth === 0) return wikitext.slice(start, i + 1);
    } else if (two === '[[') {
      braceDepth++;
      i++;
    } else if (two === ']]') {
      braceDepth--;
      i++;
    }
  }
  return null;
}

// Split a balanced template into top-level |key=value params.
// Splits only at depth 0 of nested {{ }} and [[ ]].
export function parseParams(template: string): Map<string, string> {
  const inner = template.slice(2, -2);
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < inner.length; i++) {
    const two = inner.slice(i, i + 2);
    if (two === '{{' || two === '[[') {
      depth++;
      current += two;
      i++;
    } else if (two === '}}' || two === ']]') {
      depth--;
      current += two;
      i++;
    } else if (inner[i] === '|' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += inner[i];
    }
  }
  parts.push(current);

  const params = new Map<string, string>();
  for (const part of parts.slice(1)) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim().toLowerCase();
    const value = part.slice(eq + 1).trim();
    if (key) params.set(key, value);
  }
  return params;
}

export function extractLinks(value: string): WikiLink[] {
  const links: WikiLink[] = [];
  const re = /\[\[([^\]|]*)(?:\|([^\]]*))?\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(value)) !== null) {
    links.push({ target: m[1].trim(), text: m[2] !== undefined ? m[2].trim() : null });
  }
  return links;
}

// Victor links from the infobox `victor` param; ignores self-referential "victor" links.
export function parseVictorLinks(victorValue: string): WikiLink[] {
  return extractLinks(victorValue).filter((l) => l.target.toLowerCase() !== 'victor');
}

// First District N link target inside the `district` param.
export function parseDistrict(districtValue: string): string | null {
  for (const link of extractLinks(districtValue)) {
    const m = /^District (\d+)/.exec(link.target);
    if (m) return m[1];
  }
  const bare = /^District (\d+)/.exec(districtValue.trim());
  return bare ? bare[1] : null;
}

export function parseSource(params: Map<string, string>): 'canon' | 'fanon' {
  const haystack = [params.get('appears') ?? '', params.get('mention') ?? '']
    .join(' ')
    .toLowerCase();
  return CANON_TITLES.some((t) => haystack.includes(t)) ? 'canon' : 'fanon';
}

export function slugify(target: string): string {
  return target
    .toLowerCase()
    .replace(/[()]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

export interface VictorIdentity {
  id: string;
  name: string;
  uncertainName: boolean;
}

export function victorIdentity(link: WikiLink): VictorIdentity {
  const id = slugify(link.target);
  const unnamed = /^District (\d+) (male|female)/.exec(link.target);
  if (unnamed) {
    return {
      id,
      name: `District ${unnamed[1]} ${unnamed[2]} victor`,
      uncertainName: true,
    };
  }
  return { id, name: link.text ?? link.target, uncertainName: false };
}

// Locate the Games/Quell infobox, strip refs, and parse its params.
export function parseInfobox(wikitext: string): Map<string, string> | null {
  const template = findInfobox(wikitext);
  if (!template) return null;
  return parseParams(stripRefs(template));
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

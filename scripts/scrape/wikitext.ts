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

export function parseSource(params: Map<string, string>): 'canon' | 'adaptation' | 'fanon' {
  const haystack = [params.get('appears') ?? '', params.get('mention') ?? '']
    .join(' ')
    .toLowerCase();
  // An infobox is a starting point for review, not proof of every detail on its page.
  if (/capitol couture|tribute guide|\(film\)|on stage|\[\[the hunger games:/.test(haystack)) return 'adaptation';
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

// Reduce a wikitext value to plain text: drops refs, templates, files and markup.
export function plainText(value: string): string {
  let text = stripRefs(value);
  let prev = '';
  while (prev !== text) {
    prev = text;
    text = text.replace(/\{\{[^{}]*\}\}/g, '');
  }
  return text
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, '')
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/<br\s*\/?>/gi, ', ')
    .replace(/<[^>]+>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .trim();
}

export interface TributeRow {
  districtId: string;
  link: WikiLink;
}

export interface MentorEntry {
  districtId: string;
  link: WikiLink;
  uncertain: boolean;
}

export interface TributeTable {
  tributes: TributeRow[];
  mentors: MentorEntry[];
}

// Strip a table cell's leading `attr="..." |` part.
function cellContent(raw: string): string {
  const cell = raw.replace(/^[|!]/, '');
  const pipe = cell.indexOf('|');
  if (pipe !== -1 && !cell.slice(0, pipe).includes('[[') && /=/.test(cell.slice(0, pipe))) {
    return cell.slice(pipe + 1).trim();
  }
  return cell.trim();
}

// Parse the roster table under ==Tributes==. Rows hold an optional district
// cell, a tribute link, and an optional (often rowspanned) mentor cell.
export function parseTributeTable(wikitext: string): TributeTable {
  const result: TributeTable = { tributes: [], mentors: [] };
  const start = wikitext.search(/^==\s*Tributes\s*==/m);
  if (start === -1) return result;
  const rest = wikitext.slice(start + 2);
  const end = rest.search(/^==[^=]/m);
  const section = stripRefs(end === -1 ? rest : rest.slice(0, end));
  const tableStart = section.indexOf('{|');
  if (tableStart === -1) return result;
  const table = section.slice(tableStart);

  let district: string | null = null;
  for (const row of table.split(/\n\|-[^\n]*/)) {
    const cells = row
      .split('\n')
      .filter((l) => /^[|!]/.test(l) && !/^\|[+}]/.test(l) && !l.startsWith('{|'))
      .map((l) => ({ header: l.startsWith('!'), text: cellContent(l) }));
    let tributeIdx = -1;
    const texts = cells.map((c) => c.text);
    cells.forEach(({ header, text: c }, i) => {
      // Bare numbers are districts only in header cells; elsewhere they are ages.
      const d = header ? /^(\d+)$/.exec(c.trim()) : /^'*District (\d+)'*$/.exec(c.trim());
      if (d) {
        district = d[1];
        return;
      }
      // The tribute is the first non-district, non-image cell. A link in a
      // later cell (status, notes) never names a tribute.
      if (tributeIdx === -1 && !/^\[\[(?:File|Image):[^\]]*\]\]$/i.test(c.trim())) tributeIdx = i;
    });
    if (tributeIdx === -1 || !district || extractLinks(texts[tributeIdx]).length === 0) continue;
    const tributeLink = extractLinks(texts[tributeIdx])[0];
    result.tributes.push({ districtId: district, link: tributeLink });
    for (const c of texts.slice(tributeIdx + 1)) {
      const links = extractLinks(c).filter((l) => !/^(?:File|Image):/i.test(l.target));
      if (links.length === 0) continue;
      const uncertain = /likely|unknown|possibly/i.test(c);
      for (const link of links) {
        if (!result.mentors.some((m) => m.districtId === district && m.link.target === link.target)) {
          result.mentors.push({ districtId: district, link, uncertain });
        }
      }
    }
  }
  return result;
}

// Some shorter pages use a "Known tributes" bullet list instead of a table.
// Read only the name side of each bullet: later links can be a mentor or a killer.
export function parseListedTributes(wikitext: string): TributeRow[] {
  const section = stripRefs(wikitext).split(/^=+\s*Known tributes\s*=+[ \t]*$/im)[1]?.split(/^=/m)[0];
  if (!section) return [];
  const rows: TributeRow[] = [];
  for (const line of section.split('\n')) {
    if (!/^\*\s*(?:\[\[|District \d+ (?:male|female)\b)/i.test(line)) continue;
    const [names, detail] = line.slice(1).trim().split(/\s+[-–—]\s+/, 2);
    const districtId = /\bDistrict (\d+)\b/i.exec(plainText(detail ?? ''))?.[1]
      ?? /\bDistrict (\d+) (?:male|female)\b/i.exec(names)?.[1];
    if (!districtId) continue;
    const links = extractLinks(names);
    for (const link of links.length ? links : [{ target: names.trim(), text: null }]) {
      if (!/^(?:File|Image):/i.test(link.target)) rows.push({ districtId, link });
    }
  }
  return rows;
}

export function knownValue(value: string): string | undefined {
  const text = plainText(value);
  return text && !/^(?:unknown|none|n\/a|\?)$/i.test(text) ? text : undefined;
}

export function eraFor(n: number): string {
  if (n % 25 === 0) return `${['First', 'Second', 'Third'][n / 25 - 1]} Quarter Quell`;
  if (n < 25) return 'Early Games';
  return n < 50 ? 'Second Quarter' : 'Third Quarter';
}

export function pageUrl(title: string): string {
  return `https://thehungergames.fandom.com/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
}

/** True when a wiki tribute is present locally, by name or, for unnamed wiki tributes, by an `NNN-dX-gender` id. */
export function tributeIsLocal(
  link: WikiLink,
  districtId: string,
  local: { id: string; name: string }[],
  norm: (s: string) => string,
): boolean {
  const name = norm(link.text ?? link.target);
  if (local.some((t) => norm(t.name) === name)) return true;
  const unnamed = /^District (\d+) (male|female)\b/i.exec(link.text ?? link.target);
  if (!unnamed) return false;
  const suffix = `-d${unnamed[1]}-${unnamed[2].toLowerCase()}`;
  const generic = `district ${unnamed[1]} ${unnamed[2]}`;
  return unnamed[1] === districtId && local.some((t) => t.id.endsWith(suffix) ||
    norm(t.name) === norm(generic) || norm(t.name) === norm(`${generic} victor`));
}

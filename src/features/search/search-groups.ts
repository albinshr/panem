import type { EvidenceKind } from '../../components/evidence';
import type { ArchiveSelection } from '../archive/selection';

export type SearchItem = {
  key: string;
  label: string;
  detail: string;
  basis?: EvidenceKind;
  group: 'district' | 'game' | 'person' | 'tribute' | 'fan' | 'theory';
} & (
  | { selection: ArchiveSelection }
  | { fanYear: number }
  | { path: string }
);

export type SearchGroup = SearchItem['group'];
export const searchGroupOrder: SearchGroup[] = ['district', 'game', 'person', 'tribute', 'theory', 'fan'];
export const searchGroupTitles: Record<SearchGroup, string> = {
  district: 'Districts',
  game: 'Games',
  person: 'People',
  tribute: 'Tributes',
  theory: 'Theories',
  fan: 'Fan-written records',
};

export function diverseSearchResults(results: SearchItem[], limit = 10): SearchItem[] {
  if (results.length <= limit) return results;
  const selected = new Set<number>();
  for (const group of searchGroupOrder) {
    const index = results.findIndex((item) => item.group === group);
    if (index >= 0) selected.add(index);
  }
  for (let index = 0; selected.size < limit && index < results.length; index += 1) selected.add(index);
  return [...selected].sort((a, b) => a - b).map((index) => results[index]);
}

export function groupSearchResults(results: SearchItem[]) {
  return searchGroupOrder.map((group) => ({
    group,
    title: searchGroupTitles[group],
    items: results.filter((item) => item.group === group),
  })).filter(({ items }) => items.length > 0);
}

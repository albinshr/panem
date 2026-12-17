import assert from 'node:assert/strict';
import test from 'node:test';
import { diverseSearchResults, groupSearchResults, type SearchItem } from '../../src/features/search/search-groups';

test('groupSearchResults exposes stable display headings in archive type order', () => {
  const items = [
    { key: 't', label: 'Tribute', detail: '', group: 'tribute', selection: { type: 'tribute', id: 't' } },
    { key: 'd', label: 'District', detail: '', group: 'district', selection: { type: 'district', id: '12' } },
    { key: 'f', label: 'Fan', detail: '', group: 'fan', fanYear: 74 },
  ] as SearchItem[];
  assert.deepEqual(groupSearchResults(items).map(({ group, title }) => [group, title]), [
    ['district', 'Districts'],
    ['tribute', 'Tributes'],
    ['fan', 'Fan-written records'],
  ]);
});

test('diverseSearchResults keeps one result for each represented type before filling the limit', () => {
  const item = (key: string, group: SearchItem['group']): SearchItem => ({ key, label: key, detail: '', group, path: `/${key}/` });
  const ranked = [
    item('game-1', 'game'), item('game-2', 'game'), item('game-3', 'game'), item('game-4', 'game'),
    item('district-1', 'district'), item('person-1', 'person'), item('tribute-1', 'tribute'),
    item('game-5', 'game'), item('game-6', 'game'), item('game-7', 'game'), item('game-8', 'game'),
  ];
  assert.deepEqual(diverseSearchResults(ranked, 5).map((result) => result.key), ['game-1', 'game-2', 'district-1', 'person-1', 'tribute-1']);
});

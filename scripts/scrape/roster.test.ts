import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTributeTable, plainText, eraFor, pageUrl } from './wikitext.ts';

test('plainText strips links, refs, templates and markup', () => {
  assert.equal(
    plainText(`[[74th Hunger Games arena|Forest, lake, and wheat field]]<ref name="x">{{CF|2}}</ref>`),
    'Forest, lake, and wheat field',
  );
  assert.equal(plainText(`18 days (book)<br>9 days (film)`), '18 days (book), 9 days (film)');
  assert.equal(plainText(`''[[Seneca Crane]]''{{note|a}}`), 'Seneca Crane');
});

test('10th-style table: per-row mentors', () => {
  const wt = `==Tributes==
{| class="fandom-table"
|-
| align="center" |'''District'''
| align="center" |'''Tribute'''
|-
| rowspan="2" align="center" style="background: #1E90FF;" |'''District 1'''
|[[Facet]]
|18
|[[Livia Cardew]]
|-
|[[Velvereen]]
|?
|[[Palmyra Monty]]
|}
==Arena==`;
  const t = parseTributeTable(wt);
  assert.deepEqual(t.tributes.map((r) => [r.districtId, r.link.target]), [['1', 'Facet'], ['1', 'Velvereen']]);
  assert.deepEqual(t.mentors.map((m) => [m.districtId, m.link.target, m.uncertain]), [
    ['1', 'Livia Cardew', false],
    ['1', 'Palmyra Monty', false],
  ]);
});

test('50th-style table: header-cell district, uncertain rowspan mentor', () => {
  const wt = `==Tributes==
{| class="fandom-table sortable"
! rowspan="2" |Tribute
|- style="white-space:nowrap;"
! rowspan="4" style="background:#BEE000;"| 1
! rowspan="4" style="background:#B7E400;"| 1
| style="white-space:nowrap;"| [[Panache Barker]]
| 17-18
| rowspan="4" colspan="2" | Unknown victors, likely including [[Palladium Barker]]<ref>x</ref>
|- style="white-space:nowrap;"
| style="white-space:nowrap;"| [[Silka Sharp]]
|}`;
  const t = parseTributeTable(wt);
  assert.deepEqual(t.tributes.map((r) => r.link.target), ['Panache Barker', 'Silka Sharp']);
  assert.equal(t.mentors.length, 1);
  assert.equal(t.mentors[0].link.target, 'Palladium Barker');
  assert.equal(t.mentors[0].uncertain, true);
});

test('no tributes section yields empty table', () => {
  assert.deepEqual(parseTributeTable('{{Games}}\nText'), { tributes: [], mentors: [] });
});

test('eraFor and pageUrl', () => {
  assert.equal(eraFor(10), 'Early Games');
  assert.equal(eraFor(25), 'First Quarter Quell');
  assert.equal(eraFor(50), 'Second Quarter Quell');
  assert.equal(eraFor(74), 'Third Quarter');
  assert.equal(pageUrl("74th Hunger Games"), 'https://thehungergames.fandom.com/wiki/74th_Hunger_Games');
});

test('9th-style table: links in status cells are not tributes', () => {
  const wt = `==Tributes==
{| class="fandom-table"
|-
| rowspan="2" align="center" |'''District 8'''
|District 8 male
|''Presumably'' better performing than his district partner
|-
|District 8 female
|Deceased by the end of the first day (According to [[Arachne Crane]])
|}`;
  assert.deepEqual(parseTributeTable(wt), { tributes: [], mentors: [] });
});

test('tributeIsLocal maps unnamed wiki tributes to local district+gender ids', async () => {
  const { tributeIsLocal } = await import('./wikitext.ts');
  const norm = (s: string) => s.toLowerCase().trim();
  const local = [{ id: '074-d3-female', name: 'District 3 girl' }, { id: '074-marvel', name: 'Marvel' }];
  assert.equal(tributeIsLocal({ target: 'District 3 female (74th Hunger Games)' }, '3', local, norm), true);
  assert.equal(tributeIsLocal({ target: 'District 3 male (74th Hunger Games)' }, '3', local, norm), false);
  assert.equal(tributeIsLocal({ target: 'District 4 female (74th Hunger Games)' }, '4', local, norm), false);
  assert.equal(tributeIsLocal({ target: 'Marvel' }, '1', local, norm), true);
});

test('prose roster reads names but not mentor, source or status links', async () => {
  const { parseListedTributes } = await import('./wikitext.ts');
  const rows = parseListedTributes(`===Known tributes===
* [[A]] - [[District 7]] ([[victor]]) - mentored by [[B]]
* [[District 12 female (73rd HG)|District 12 female]] and [[District 12 male (73rd HG)|Sage Blanken]] - [[District 12]]
* District 4 male - District 4
* 22 unknown tributes from Districts 1-12
===Arena===
* [[Not a tribute]] - District 8`);
  assert.deepEqual(rows.map(r => [r.districtId, r.link.text ?? r.link.target]), [
    ['7', 'A'], ['12', 'District 12 female'], ['12', 'Sage Blanken'], ['4', 'District 4 male'],
  ]);
});

test('an unknown arena is absent, not a landscape named Unknown', async () => {
  const { knownValue } = await import('./wikitext.ts');
  for (const value of [' Unknown ', 'None', '?', '']) assert.equal(knownValue(value), undefined);
  assert.equal(knownValue('[[Capitol Arena]]'), 'Capitol Arena');
});

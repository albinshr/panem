import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseInfobox,
  parseVictorLinks,
  parseDistrict,
  parseSource,
  victorIdentity,
  slugify,
  ordinal,
} from './wikitext.ts';

test('capitol couture victor: links, district, adaptation source', () => {
  const wikitext = `{{Games
|victor=[[Porter Millicent Tripp]]
|district=[[District 5]]
|mention=[[Capitol Couture]]
}}`;
  const params = parseInfobox(wikitext)!;
  assert.ok(params);
  const victors = parseVictorLinks(params.get('victor')!);
  assert.equal(victors.length, 1);
  assert.equal(victors[0].target, 'Porter Millicent Tripp');
  assert.equal(parseDistrict(params.get('district')!), '5');
  assert.equal(parseSource(params), 'adaptation');
});

test('74th-style two victors; ref with pipe and nested template in other params', () => {
  const wikitext = `{{Games
|victor=[[Katniss Everdeen]] and [[Peeta Mellark]]
|district=[[District 12]]
|mention=''[[Mockingjay]]''<ref name="cf">As seen in [[Catching Fire|the second book]]</ref>
|arena=[[Arena|Forest]] {{nested|with=pipe|other=[[Link|a|b]]}}
|notes=Some text<ref>ref with | pipe and {{template|x}}</ref> tail
}}`;
  const params = parseInfobox(wikitext)!;
  const victors = parseVictorLinks(params.get('victor')!);
  assert.equal(victors.length, 2);
  assert.deepEqual(victors.map((v) => v.target), ['Katniss Everdeen', 'Peeta Mellark']);
  assert.equal(parseSource(params), 'canon');
  assert.equal(params.get('notes'), 'Some text tail');
});

test('victor None / Unknown yield no victors', () => {
  for (const value of ['None', 'Unknown', '']) {
    const params = parseInfobox(`{{Games\n|victor=${value}\n|district=[[District 1]]\n}}`)!;
    assert.equal(parseVictorLinks(params.get('victor') ?? '').length, 0);
  }
});

test('unnamed district victor: slug, display name, uncertain name', () => {
  const params = parseInfobox(
    `{{Games\n|victor=[[District 2 male (73rd HG)|District 2 male]]<ref name="x" />\n|district=[[District 2]]\n}}`,
  )!;
  const victors = parseVictorLinks(params.get('victor')!);
  assert.equal(victors.length, 1);
  const identity = victorIdentity(victors[0]);
  assert.equal(identity.id, 'district-2-male-73rd-hg');
  assert.equal(identity.name, 'District 2 male victor');
  assert.equal(identity.uncertainName, true);
  assert.equal(slugify('Porter Millicent Tripp'), 'porter-millicent-tripp');
});

test('quote template before infobox; ballad mention is canon', () => {
  const wikitext = `{{Quote|Some quote here|Someone}}
{{Games
|victor=[[Mags Flanagan]]
|district=[[District 4]]
|mention=''[[The Ballad of Songbirds and Snakes]]'' (alluded to)
}}`;
  const params = parseInfobox(wikitext)!;
  assert.ok(params);
  const victors = parseVictorLinks(params.get('victor')!);
  assert.equal(victors[0].target, 'Mags Flanagan');
  assert.equal(parseSource(params), 'canon');
});

test('ordinal suffixes', () => {
  const cases: Array<[number, string]> = [
    [1, '1st'], [2, '2nd'], [3, '3rd'], [4, '4th'],
    [11, '11th'], [12, '12th'], [13, '13th'],
    [21, '21st'], [22, '22nd'], [23, '23rd'], [73, '73rd'],
  ];
  for (const [n, expected] of cases) {
    assert.equal(ordinal(n), expected);
  }
});

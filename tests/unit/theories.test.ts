import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { TheorySchema, type Theory } from '../../src/data/theories/schema';
import { theoryReferencePath } from '../../src/features/theories/paths';
import { theoryIndex } from '../../scripts/vite-theory-index.mjs';

const dir = join(import.meta.dirname, '../../src/data/theories');
const theories: Theory[] = readdirSync(dir)
  .filter((file) => file.endsWith('.json'))
  .map((file) => TheorySchema.parse(JSON.parse(readFileSync(join(dir, file), 'utf8'))));

test('theory files present both evidence and uncertainty boundaries', () => {
  assert.equal(theories.length >= 7, true);
  for (const theory of theories) {
    assert.equal(theory.evidence.some((item) => item.side !== 'for'), true, `${theory.id} needs context or opposing evidence`);
    assert.equal(theory.analysis.length >= 2, true, `${theory.id} needs a readable answer and a boundary`);
    for (const source of theory.sources) {
      assert.equal(source.url.startsWith('https://thehungergames.fandom.com/wiki/'), true);
      assert.equal(Number.isInteger(source.revisionId), true);
    }
  }
});

test('inline citation sources must also be article sources', () => {
  const theory = structuredClone(theories.find((entry) => entry.id === 'foxface-nightlock')!);
  theory.evidence[0].citations[0].source = {
    title: 'Nightlock',
    url: 'https://thehungergames.fandom.com/wiki/Nightlock',
    revisionId: 971972,
  };
  assert.equal(TheorySchema.safeParse(theory).success, false);
});

test('theory references use existing archive routes', () => {
  assert.equal(theoryReferencePath({ type: 'person', id: 'katniss-everdeen', label: 'Katniss Everdeen' }), '/people/katniss-everdeen/');
  assert.equal(theoryReferencePath({ type: 'tribute', id: '074-foxface', label: 'Foxface' }), '/tributes/074-foxface/');
  assert.equal(theoryReferencePath({ type: 'district', id: '12', label: 'District 12' }), '/districts/12/');
  assert.equal(theoryReferencePath({ type: 'game', id: 74, label: '74th Hunger Games' }), '/games/74/');
});

test('theory search index stays small and excludes article prose', () => {
  const plugin = theoryIndex() as {
    configResolved: (config: { root: string; command: string }) => void;
    load: (id: string) => string | undefined;
  };
  plugin.configResolved({ root: process.cwd(), command: 'build' });
  const watched: string[] = [];
  const code = plugin.load.call({ addWatchFile: (file: string) => watched.push(file) }, '\0virtual:theory-search-index');
  assert.ok(code);
  const rows = JSON.parse(code.replace(/^export default /, '')) as Array<[string, string, string]>;
  assert.equal(rows.length, theories.length);
  assert.equal(rows.every(([, id, question]) => id.length > 0 && question.length <= 180), true);
  assert.equal(JSON.stringify(rows).length < 1500, true);
  assert.equal(watched.length, theories.length + 1);
});

test('theory sources must use HTTPS', () => {
  const theory = structuredClone(theories[0]);
  theory.sources[0].url = theory.sources[0].url.replace('https://', 'http://');
  assert.equal(TheorySchema.safeParse(theory).success, false);
});

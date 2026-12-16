import assert from 'node:assert/strict';
import test from 'node:test';
import { evidenceFor } from '../../src/components/evidence';

test('an uncertain or missing detail has no implied source', () => {
  assert.equal(evidenceFor({ source: 'canon', name: 'Unnamed tribute', uncertain: ['name'] }, 'name'), undefined);
  assert.equal(evidenceFor({ source: 'canon', gamesWon: [], uncertain: ['gamesWon'] }, 'gamesWon'), undefined);
  assert.equal(evidenceFor({ source: 'canon', region: 'Unknown' }, 'region'), undefined);
  assert.equal(evidenceFor({ source: 'canon' }, 'age'), undefined);
});

test('an explicit source and a confidence flag can describe the same detail', () => {
  const person = { source: 'canon', gamesWon: [11], uncertain: ['gamesWon'], fieldBasis: { gamesWon: 'companion' } } as const;
  assert.equal(evidenceFor(person), 'book');
  assert.equal(evidenceFor(person, 'gamesWon'), 'companion');
});

test('undated placement rows inherit the game source only for supported facts', () => {
  assert.equal(evidenceFor({ causeOfDeath: 'Survived', uncertain: [] }, 'causeOfDeath', 'film'), 'film');
  assert.equal(evidenceFor({ placeMin: 17, uncertain: ['place'] }, 'placeMin', 'book'), undefined);
});

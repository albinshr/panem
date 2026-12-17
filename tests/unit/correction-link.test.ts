import assert from 'node:assert/strict';
import test from 'node:test';
import { continuityForBasis, correctionHref, revisionSummary } from '../../src/components/CorrectionLink';

test('correction links prefill record, continuity, field and source revision as plain text', () => {
  const href = correctionHref({
    selection: { type: 'fan-tribute', id: 'fan-g074-d12-1' },
    recordKind: 'fan-written tribute',
    continuity: 'fan-written continuity',
    displayedField: 'placement',
    sourceRevision: '74th Hunger Games revision 12345',
  });
  const url = new URL(href);
  assert.equal(url.origin + url.pathname, 'https://github.com/albinshr/panem/issues/new');
  assert.equal(url.searchParams.get('template'), 'data-correction.yml');
  assert.equal(url.searchParams.get('record'), 'fan-written tribute /tributes/fan-g074-d12-1/');
  assert.equal(url.searchParams.get('continuity'), 'fan-written continuity');
  assert.equal(url.searchParams.get('displayed-field'), 'placement');
  assert.equal(url.searchParams.get('source-revision'), '74th Hunger Games revision 12345');
});

test('correction links can use the exact fan reader or embedded account path', () => {
  const embedded = new URL(correctionHref({
    selection: { type: 'game', id: 74 },
    path: '/games/74/#fan-chronicle',
    recordKind: 'fan-written game account',
  }));
  const standalone = new URL(correctionHref({
    selection: { type: 'game', id: 74 },
    path: '/field-notes/74/',
    recordKind: 'fan-written game account',
  }));
  assert.equal(embedded.searchParams.get('record'), 'fan-written game account /games/74/#fan-chronicle');
  assert.equal(standalone.searchParams.get('record'), 'fan-written game account /field-notes/74/');
});

test('continuity and revision helpers compact record provenance', () => {
  assert.equal(continuityForBasis('book'), 'book canon');
  assert.equal(continuityForBasis('film'), 'adaptation material');
  assert.equal(continuityForBasis('inference'), 'inference or theory');
  assert.equal(continuityForBasis(undefined), undefined);
  assert.equal(revisionSummary([
    { title: 'Katniss Everdeen', url: 'https://example.com/a', revisionId: 12 },
    { title: '74th Hunger Games', url: 'https://example.com/b', revisionId: 34 },
  ]), 'Katniss Everdeen revision 12; 74th Hunger Games revision 34');
});

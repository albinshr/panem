import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ATLAS_LAYERS,
  defaultViewportForMode,
  parseAtlasUrlState,
  withAtlasQuery,
  writeAtlasQueryParams,
} from '../../src/features/map/atlas-url-state';

test('atlas URLs parse edition, layers, scale and pan forgivingly', () => {
  const parsed = parseAtlasUrlState('?atlas=geography&scale=2.1344&x=-80.04&y=-60&layers=production,rail');
  assert.equal(parsed.mode, 'geography');
  assert.deepEqual(parsed.layers, { production: true, rail: true, ruins: false, admin: false });
  assert.equal(parsed.viewport?.scale, 2.1344);
  assert.equal(parsed.viewport?.tx, -80.04);
  assert.equal(parsed.viewport?.ty, -60);
});

test('invalid or partial atlas state falls back without throwing', () => {
  for (const search of [
    '?atlas=moon&scale=nan&x=1&y=2&layers=unknown',
    '?scale=2&x=1',
    '?scale=0&x=1&y=2',
  ]) {
    const parsed = parseAtlasUrlState(search);
    assert.equal(parsed.mode, 'districts');
    assert.deepEqual(parsed.layers, DEFAULT_ATLAS_LAYERS);
    assert.equal(parsed.viewport, undefined);
  }
  assert.deepEqual(parseAtlasUrlState('?layers=').layers, { production: false, rail: false, ruins: false, admin: false });
});

test('atlas query writing keeps unrelated params and omits default state', () => {
  const params = new URLSearchParams('q=74&atlas=bad&scale=1&x=2&y=3&layers=unknown');
  writeAtlasQueryParams(params, {
    mode: 'districts',
    layers: { ...DEFAULT_ATLAS_LAYERS },
    viewport: defaultViewportForMode('districts'),
    homeViewport: defaultViewportForMode('districts'),
    homeViewportImplied: true,
  });
  assert.equal(params.get('q'), '74');
  for (const key of ['atlas', 'scale', 'x', 'y', 'layers']) assert.equal(params.has(key), false, key);
});

test('atlas query writing rounds custom viewport and serializes active layers', () => {
  const params = new URLSearchParams('q=74');
  writeAtlasQueryParams(params, {
    mode: 'geography',
    layers: { production: true, rail: true, ruins: false, admin: false },
    viewport: { scale: 2.1344, tx: -80.04, ty: -60 },
    homeViewport: defaultViewportForMode('geography'),
    homeViewportImplied: true,
  });
  assert.equal(params.get('q'), '74');
  assert.equal(params.get('atlas'), 'geography');
  assert.equal(params.get('scale'), '2.134');
  assert.equal(params.get('x'), '-80');
  assert.equal(params.get('y'), '-60');
  assert.equal(params.get('layers'), 'production,rail');
});

test('record viewport state is not mistaken for the home viewport', () => {
  const params = new URLSearchParams();
  writeAtlasQueryParams(params, {
    mode: 'districts',
    layers: { ...DEFAULT_ATLAS_LAYERS, admin: true },
    viewport: defaultViewportForMode('districts'),
    homeViewport: defaultViewportForMode('districts'),
    homeViewportImplied: false,
  });
  assert.equal(params.get('scale'), '0.93');
  assert.equal(params.get('x'), '40');
  assert.equal(params.get('y'), '32');
  assert.equal(params.get('layers'), 'production,rail,ruins,admin');

  const empty = new URLSearchParams();
  writeAtlasQueryParams(empty, {
    mode: 'districts',
    layers: { production: false, rail: false, ruins: false, admin: false },
    homeViewport: defaultViewportForMode('districts'),
    homeViewportImplied: true,
  });
  assert.equal(empty.get('layers'), '');
});

test('withAtlasQuery carries only atlas params and keeps fragments intact', () => {
  const path = withAtlasQuery('/games/74/#fan-chronicle', '?q=74&atlas=geography&layers=production&scale=2&x=1&y=2');
  assert.equal(path, '/games/74/?atlas=geography&scale=2&x=1&y=2&layers=production#fan-chronicle');
  assert.equal(withAtlasQuery('/people/', '?q=74'), '/people/');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  indexFromPath,
  navigateTo,
  sameSelection,
  selectionFromHash,
  selectionFromPath,
  selectionKey,
  selectionToHash,
  selectionToPath,
  type ArchiveSelection,
} from '../../src/features/archive/selection';

const records: ArchiveSelection[] = [
  { type: 'district', id: '12' },
  { type: 'game', id: 74 },
  { type: 'person', id: 'mags-flanagan' },
  { type: 'tribute', id: '074-rue' },
];

test('selection keys, hashes and record paths round-trip every archive type', () => {
  for (const selection of records) {
    assert.equal(selectionKey(selection), `${selection.type}:${selection.id}`);
    assert.equal(selectionFromHash(selectionToHash(selection))?.type, selection.type);
    assert.deepEqual(selectionFromPath(selectionToPath(selection)), selection);
  }
  assert.deepEqual(selectionFromHash('#/person/a%20b%2F1'), { type: 'person', id: 'a b/1' });
  assert.deepEqual(selectionFromPath('/people/a%20b%2F1/'), { type: 'person', id: 'a b/1' });
});

test('null and malformed selections fail closed without throwing', () => {
  assert.equal(selectionToHash(null), '');
  assert.equal(selectionToPath(null), '/');
  assert.equal(sameSelection(null, null), true);
  assert.equal(sameSelection(null, records[0]), false);
  for (const hash of ['', '#/', '#/unknown/1', '#/game/0', '#/game/1.5', '#/person/', '#/person/%E0%A4%A']) {
    assert.doesNotThrow(() => selectionFromHash(hash));
    assert.equal(selectionFromHash(hash), null, hash);
  }
  for (const path of ['', '/', '/unknown/1/', '/game/74/', '/games/0/', '/games/1.5/', '/people/mags-flanagan/extra/']) {
    assert.doesNotThrow(() => selectionFromPath(path));
    assert.equal(selectionFromPath(path), null, path);
  }
});

test('sameSelection compares type and stringified id, not object identity', () => {
  assert.equal(sameSelection({ type: 'game', id: 74 }, { type: 'game', id: 74 }), true);
  assert.equal(sameSelection({ type: 'district', id: '12' }, { type: 'person', id: '12' }), false);
});

test('index paths include timeline and reject records or unknown pages', () => {
  for (const [path, expected] of [
    ['/search/', 'search'], ['/districts/', 'districts'], ['/games/', 'games'], ['/timeline/', 'timeline'], ['/people/', 'people'],
    ['/field-notes/', 'field-notes'], ['/reading-room/', 'reading-room'], ['/about/', 'about'],
  ] as const) assert.equal(indexFromPath(path), expected, path);
  for (const path of ['/', '/games/74/', '/unknown/']) assert.equal(indexFromPath(path), null, path);
});

test('navigateTo pushes the path and emits popstate for in-app listeners', () => {
  const calls: unknown[][] = [];
  const events: Event[] = [];
  class TestPopStateEvent extends Event {}
  const originalWindow = globalThis.window;
  const originalPopStateEvent = globalThis.PopStateEvent;
  globalThis.window = {
    history: { pushState: (...args: unknown[]) => calls.push(args) },
    dispatchEvent: (event: Event) => { events.push(event); return true; },
  } as Window & typeof globalThis;
  globalThis.PopStateEvent = TestPopStateEvent as typeof PopStateEvent;
  try {
    navigateTo('/people/mags-flanagan/');
    assert.deepEqual(calls, [[null, '', '/people/mags-flanagan/']]);
    assert.equal(events.length, 1);
    assert.equal(events[0].type, 'popstate');
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalPopStateEvent === undefined) delete globalThis.PopStateEvent;
    else globalThis.PopStateEvent = originalPopStateEvent;
  }
});

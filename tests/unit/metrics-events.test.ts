import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { METRIC_EVENTS } from '../../src/lib/metrics';

const EXPECTED_EVENTS = [
  'pageview',
  'share_copy',
  'share_native',
  'search',
  'map_click',
  'archive_error',
  'daily_question_answer',
  'passport_milestone',
  'arena_pick',
  'arena_started',
  'arena_finished',
  'arena_share_copy',
  'record_open_after_arena',
  'reaping_started',
  'reaping_solved',
];

test('client metrics expose exactly the expected event set', () => {
  assert.deepEqual([...METRIC_EVENTS], EXPECTED_EVENTS);
});

test('Pages Function allowlist matches the client event set', () => {
  const source = readFileSync('functions/api/event.ts', 'utf8');
  const match = /const EVENTS = new Set\(\[([\s\S]*?)\]\)/.exec(source);
  assert(match, 'expected an inline EVENTS array');
  const functionEvents = Array.from(match[1].matchAll(/"([^"]+)"/g), ([, event]) => event);
  assert.deepEqual([...functionEvents].sort(), [...METRIC_EVENTS].sort());
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('Pages Functions are invoked only for API routes', () => {
  const routes = JSON.parse(readFileSync('public/_routes.json', 'utf8'));
  assert.equal(routes.version, 1);
  assert.deepEqual(routes.include, ['/api/*']);
  assert.deepEqual(routes.exclude, []);
});

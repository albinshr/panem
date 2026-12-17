import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestPost } from '../../functions/api/event';

interface DataPoint {
  blobs: string[];
  doubles: number[];
  indexes: string[];
}

async function post(body: unknown, headers: Record<string, string> = {}) {
  const writes: DataPoint[] = [];
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  const request = new Request('https://panem-io.pages.dev/api/event', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: text,
  });
  const response = await onRequestPost({
    request,
    env: {
      METRICS: {
        writeDataPoint(point: DataPoint) { writes.push(point); },
      },
    },
  } as Parameters<typeof onRequestPost>[0]);
  return { response, writes };
}

test('valid events write one privacy-limited Analytics Engine point', async () => {
  const { response, writes } = await post({ event: 'pageview', path: '/games/74/', referrer: 'https://www.google.com/search?q=panem' });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0], {
    blobs: ['pageview', '/games/74/', 'www.google.com', ''],
    doubles: [1],
    indexes: ['pageview'],
  });
});

test('unknown events and malformed bodies are rejected without writes', async () => {
  for (const body of [{ event: 'click', path: '/' }, 'not json', null, []]) {
    const { response, writes } = await post(body);
    assert.equal(response.status, 400, JSON.stringify(body));
    assert.equal(writes.length, 0);
  }
});

test('oversized bodies are rejected before parsing', async () => {
  const { response, writes } = await post(`{"event":"pageview","path":"/","padding":"${'x'.repeat(1024)}"}`);
  assert.equal(response.status, 413);
  assert.equal(writes.length, 0);
});

test('cross-site posts are forbidden without writes', async () => {
  const { response, writes } = await post({ event: 'pageview', path: '/' }, { 'sec-fetch-site': 'cross-site' });
  assert.equal(response.status, 403);
  assert.equal(writes.length, 0);
});

test('foreign or malformed origins are forbidden without writes', async () => {
  for (const origin of ['https://evil.example', 'not a url']) {
    const { response, writes } = await post({ event: 'pageview', path: '/' }, { origin });
    assert.equal(response.status, 403, origin);
    assert.equal(writes.length, 0);
  }
});

test('paths must be local and start with a slash', async () => {
  for (const path of ['https://evil.example', 'games/74/']) {
    const { response, writes } = await post({ event: 'pageview', path });
    assert.equal(response.status, 400, path);
    assert.equal(writes.length, 0);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBoundedBody } from '../src/response-body.js';
import { handler } from '../src/server.js';
import { cacheClear, cacheGet, cacheSet } from '../src/cache.js';

function response() {
  return { status: 0, headers: {}, writeHead(status, headers) { this.status = status; this.headers = headers; }, end(body) { this.body = body; } };
}

test('bounded body rejects declared and chunked overflow and cancels streams', async () => {
  let cancelled = false;
  const large = new Response(new ReadableStream({ cancel() { cancelled = true; } }), { headers: { 'content-length': '100' } });
  await assert.rejects(readBoundedBody(large, 10), /size limit/);
  assert.equal(cancelled, true);
  const chunked = new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(11)); }, cancel() { cancelled = true; } }));
  cancelled = false;
  await assert.rejects(readBoundedBody(chunked, 10), /size limit/);
  assert.equal(cancelled, true);
  assert.equal((await readBoundedBody(new Response('hello'), 5)).toString(), 'hello');
});

test('image proxy refuses insecure URLs, credentials, ports and off-list hosts before fetch', async () => {
  for (const url of ['http://static.cricbuzz.com/x.png', 'https://u:p@static.cricbuzz.com/x.png', 'https://static.cricbuzz.com:444/x.png', 'https://127.0.0.1/x.png']) {
    const res = response();
    await handler({ method: 'GET', url: '/img?u=' + encodeURIComponent(url), headers: {} }, res);
    assert.ok([400, 403].includes(res.status));
  }
});

test('image proxy disables redirects and isolates SVG documents', async () => {
  const original = global.fetch;
  try {
    global.fetch = async (url, options) => {
      assert.equal(options.redirect, 'error');
      return new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } });
    };
    const res = response();
    await handler({ method: 'GET', url: '/img?u=https://static.cricbuzz.com/x.svg', headers: {} }, res);
    assert.equal(res.status, 200);
    assert.match(res.headers['Content-Security-Policy'], /sandbox/);
    assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');
  } finally { global.fetch = original; }
});

test('oversized search is rejected without touching providers', async () => {
  const res = response();
  await handler({ method: 'GET', url: '/cb/search?q=' + 'x'.repeat(121), headers: {} }, res);
  assert.equal(res.status, 400);
});

test('warm-instance cache has bounded cardinality', () => {
  cacheClear();
  for (let i = 0; i <= 1000; i++) cacheSet('key' + i, i, 60);
  assert.equal(cacheGet('key0'), undefined);
  assert.equal(cacheGet('key1000'), 1000);
  cacheClear();
});

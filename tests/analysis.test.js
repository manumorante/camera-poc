import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import handler from '../api/analyze.js';
import { describeImage } from '../server/analyze-image.js';
import { createRateLimiter } from '../server/rate-limit.js';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);

function request(body = jpeg, headers = {}) {
  return new Request('https://camera.example/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg', 'x-vercel-oidc-token': 'test-token', ...headers },
    body,
  });
}

afterEach(() => mock.restoreAll());

test('rejects unsupported methods without contacting the provider', async () => {
  const provider = mock.method(globalThis, 'fetch');
  const response = await handler.fetch(new Request('https://camera.example/api/analyze'));
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
  assert.equal(provider.mock.callCount(), 0);
});

test('rejects invalid images and oversized bodies before contacting the provider', async () => {
  const provider = mock.method(globalThis, 'fetch');
  const cases = [
    [request(jpeg, { 'Content-Type': 'text/plain' }), 415],
    [request(Buffer.alloc(0)), 400],
    [request(Buffer.from('not a photo')), 400],
    [request(jpeg, { 'Content-Length': '1500001' }), 413],
    [request(Buffer.alloc(1_500_001)), 413],
    [request(jpeg, { 'Sec-Fetch-Site': 'cross-site' }), 403],
  ];
  for (const [input, status] of cases) assert.equal((await handler.fetch(input)).status, status);
  assert.equal(provider.mock.callCount(), 0);
});

test('sends the JPEG to a fixed model endpoint and returns only description text', async () => {
  const provider = mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://ai-gateway.vercel.sh/v1/chat/completions');
    assert(options.headers.Authorization.startsWith('Bearer '));
    const body = JSON.parse(options.body);
    assert.equal(body.max_tokens, 350);
    assert.equal(body.messages[1].content[1].image_url.url, `data:image/jpeg;base64,${jpeg.toString('base64')}`);
    return Response.json({ choices: [{ message: { content: ' Una taza azul. ' } }], internal: 'private' });
  });
  const response = await handler.fetch(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { text: 'Una taza azul.' });
  assert.equal(provider.mock.callCount(), 1);
});

test('maps provider failures without exposing provider response details', async () => {
  for (const status of [401, 402, 403, 429, 500]) {
    mock.method(globalThis, 'fetch', async () => new Response('private provider details', { status }));
    const response = await handler.fetch(request());
    assert.equal(response.status, status === 429 ? 429 : 503);
    const result = await response.json();
    assert.equal(typeof result.error, 'string');
    assert(!JSON.stringify(result).includes('private provider details'));
    mock.restoreAll();
  }
});

test('handles empty, invalid, timed-out and disconnected provider responses', async () => {
  for (const response of [Response.json({ choices: [] }), new Response('not json')]) {
    mock.method(globalThis, 'fetch', async () => response);
    await assert.rejects(() => describeImage(jpeg, 'test-token'), /no ha devuelto/);
    mock.restoreAll();
  }
  mock.method(globalThis, 'fetch', async () => { throw new DOMException('timeout', 'TimeoutError'); });
  await assert.rejects(() => describeImage(jpeg, 'test-token'), { status: 504 });
  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () => { throw new TypeError('fetch failed'); });
  await assert.rejects(() => describeImage(jpeg, 'test-token'), /No se pudo conectar/);
});

test('request limiter rejects bursts and allows requests after the window expires', () => {
  let time = 0;
  const allow = createRateLimiter({ limit: 2, interval: 1000, now: () => time });
  assert.equal(allow(), true);
  assert.equal(allow(), true);
  assert.equal(allow(), false);
  time = 1000;
  assert.equal(allow(), true);
});

import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import handler from '../api/analyze.js';
import { createRateLimiter } from '../server/rate-limit.js';
import { readWhiteboard } from '../server/read-whiteboard.js';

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

const exercise = {
  name: 'Peso muerto rumano',
  nameEn: 'Romanian Deadlift',
  original: 'RDL 4x10 60kg',
  sets: '4',
  reps: '10',
  load: '60 kg',
  uncertain: false,
};

function reply(workout) {
  return Response.json({ choices: [{ message: { content: JSON.stringify(workout) } }], internal: 'private' });
}

test('sends the JPEG to a fixed model endpoint and returns only the workout', async () => {
  const provider = mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://ai-gateway.vercel.sh/v1/chat/completions');
    assert(options.headers.Authorization.startsWith('Bearer '));
    const body = JSON.parse(options.body);
    assert.equal(body.max_tokens, 3000);
    assert.equal(body.response_format.json_schema.strict, true);
    assert.equal(body.messages[1].content[1].image_url.url, `data:image/jpeg;base64,${jpeg.toString('base64')}`);
    return reply({ title: ' Pierna ', blocks: [{ part: 'Fuerza', instructions: '', exercises: [exercise] }] });
  });
  const response = await handler.fetch(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    workout: { title: 'Pierna', blocks: [{ part: 'Fuerza', instructions: '', exercises: [exercise] }] },
  });
  assert.equal(provider.mock.callCount(), 1);
});

test('drops unknown fields, wrong types and empty rows', async () => {
  mock.method(globalThis, 'fetch', async () =>
    reply({
      blocks: [
        { part: 'Otra', exercises: [{ name: 'plancha', reps: 45, extra: 'x', uncertain: 'yes' }, {}, null] },
        { name: 'Vacío', exercises: 'none' },
      ],
    }),
  );
  assert.deepEqual(await readWhiteboard(jpeg, 'test-token'), {
    title: '',
    blocks: [
      {
        part: '',
        instructions: '',
        exercises: [{ name: 'Plancha', nameEn: '', original: '', sets: '', reps: '', load: '', uncertain: false }],
      },
    ],
  });
});

test('treats a lone number as repetitions unless the whiteboard writes sets', async () => {
  const exercises = [
    { name: 'Burpees', original: '8 burpees', sets: '8', reps: '' },
    { name: 'Plancha', original: 'plancha 3 series', sets: '3', reps: '' },
    { name: 'Fondos', original: 'fondos 3x', sets: '3', reps: '' },
  ];
  mock.method(globalThis, 'fetch', async () => reply({ blocks: [{ exercises }] }));
  const { blocks } = await readWhiteboard(jpeg, 'test-token');
  assert.deepEqual(
    blocks[0].exercises.map(({ sets, reps }) => [sets, reps]),
    [
      ['', '8'],
      ['3', ''],
      ['3', ''],
    ],
  );
});

test('does not give a whole block the time of one exercise', async () => {
  const exercises = [{ name: 'Remo', reps: "5'" }, { name: 'Movilidad de cadera' }];
  mock.method(globalThis, 'fetch', async () =>
    reply({
      blocks: [
        { instructions: "5'", exercises },
        { instructions: '3 rondas', exercises },
      ],
    }),
  );
  const { blocks } = await readWhiteboard(jpeg, 'test-token');
  assert.deepEqual(
    blocks.map(({ instructions }) => instructions),
    ['', '3 rondas'],
  );
});

test('explains when the photo has no exercises', async () => {
  mock.method(globalThis, 'fetch', async () => reply({ title: '', blocks: [] }));
  const response = await handler.fetch(request());
  assert.equal(response.status, 422);
  assert.match((await response.json()).error, /No se han encontrado ejercicios/);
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
  for (const response of [
    Response.json({ choices: [] }),
    new Response('not json'),
    reply({}),
    Response.json({ choices: [{ message: { content: '{"blocks": [' } }] }),
  ]) {
    mock.method(globalThis, 'fetch', async () => response);
    await assert.rejects(() => readWhiteboard(jpeg, 'test-token'), /no ha devuelto/);
    mock.restoreAll();
  }
  mock.method(globalThis, 'fetch', async () => {
    throw new DOMException('timeout', 'TimeoutError');
  });
  await assert.rejects(() => readWhiteboard(jpeg, 'test-token'), { status: 504 });
  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('fetch failed');
  });
  await assert.rejects(() => readWhiteboard(jpeg, 'test-token'), /No se pudo conectar/);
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

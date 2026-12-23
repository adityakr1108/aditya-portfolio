import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/contact.js';

const origin = 'https://portfolio.example';
const sample = {
  name: 'Sam Patel',
  email: 'sam+web@example.net',
  message: 'Hello!\nCould we discuss my project?',
  attempt: 'eb99169d-c447-45b9-9d51-bb5c0c5c095a',
  website: ''
};
const configured = { RESEND_API_KEY: 'fake-test-key' };

function send(data = sample, headers = {}, env = configured) {
  const request = new Request(origin + '/api/contact', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    body: typeof data === 'string' ? data : JSON.stringify(data)
  });
  return onRequest({ request, env });
}

test('delivers plain text to the owner and makes the visitor the reply address', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'sent-test' }));
  const res = await send({ ...sample, to: 'other@example.org', from: 'other@example.org', html: '<img>' });
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(fetchMock.mock.callCount(), 1);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, 'https://api.resend.com/emails');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers.Authorization, 'Bearer fake-test-key');
  assert.equal(options.headers['Idempotency-Key'], 'portfolio/' + sample.attempt);
  const body = JSON.parse(options.body);
  assert.equal(body.from, 'Aditya Kumar <contact@adityakr1108.tech>');
  assert.deepEqual(body.to, ['contact@adityakr1108.tech']);
  assert.equal(body.reply_to, sample.email);
  assert.ok(body.text.includes(sample.message));
  assert.equal(body.html, undefined);
});

test('rejects invalid input, cross-site requests and missing configuration before fetch', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected request'); });
  assert.equal((await onRequest({ request: new Request(origin + '/api/contact'), env: {} })).status, 405);
  assert.equal((await send(sample, { Origin: 'https://other.example' })).status, 403);
  assert.equal((await send(sample, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await send(sample, {}, {})).status, 503);
  assert.equal((await send('malformed')).status, 400);
  for (const fields of [
    { website: 'spam' }, { name: 'a\r\nBcc: someone' }, { message: '   ' },
    { message: 'x'.repeat(4001) }, { message: 'x'.repeat(30000) }, { name: null },
    { email: 'not-an-email' }, { email: 'x@x.com,y@y.com' }, { attempt: 'bad key' }
  ]) assert.equal((await send({ ...sample, ...fields })).status, 400);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('failed or unconfirmed deliveries never return success or leak the provider response', async t => {
  const replies = [
    () => Response.json({ error: 'sensitive' }, { status: 403 }),
    () => Response.json({}),
    () => { throw new Error('sensitive'); },
    () => new Response(null, { status: 429 })
  ];
  t.mock.method(globalThis, 'fetch', async () => replies.shift()());
  for (const status of [502, 502, 502, 429]) {
    const res = await send();
    assert.equal(res.status, status);
    assert.deepEqual(await res.json(), { ok: false });
  }
});

test('limits bursts from the same visitor', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'sent-test' }));
  for (const status of [200, 200, 200, 200, 429]) {
    const res = await send(sample, { 'CF-Connecting-IP': '192.0.2.1' });
    assert.equal(res.status, status);
  }
  assert.equal(fetchMock.mock.callCount(), 4);
});

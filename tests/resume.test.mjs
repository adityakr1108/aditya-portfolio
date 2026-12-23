import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { onRequest } from '../functions/resume/[[path]].js';

globalThis.crypto ??= webcrypto;
const token = 'a'.repeat(64);
const digest = createHash('sha256').update(token).digest('hex');
const pdf = await readFile('assets/aditya-kumar-cv.pdf');
const updated = Buffer.concat([pdf, Buffer.from('\n')]);

function fixture() {
  const data = new Map();
  const env = {
    RESUME_TOKEN_SHA256: digest,
    RESUME_KV: {
      put: (key, value) => data.set(key, value),
      get: key => data.get(key)
    },
    ASSETS: { fetch(url) {
      assert.equal(url, 'https://portfolio.example/assets/aditya-kumar-cv.pdf');
      return new Response(pdf, { headers: { 'Content-Type': 'application/pdf' } });
    } }
  };
  const call = (path = '/resume', init) => onRequest({
    request: new Request('https://portfolio.example' + path, init), env
  });
  const put = (body = updated, override = {}) => call('/resume', {
    method: 'PUT', body, headers: {
      Authorization: 'Bearer ' + token, 'Content-Type': 'application/pdf',
      'Content-Length': body.length, ...override
    }
  });
  return { env, call, put, data };
}

test('both routes serve the current CV until the first successful update', async () => {
  const { call, put } = fixture();
  for (const expected of [pdf, updated]) {
    for (const [route, mode] of [['/resume', 'inline'], ['/resume/download', 'attachment']]) {
      const response = await call(route);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Content-Disposition'), mode + '; filename="Aditya-Kumar-CV.pdf"');
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      assert.equal(response.headers.get('Content-Type'), 'application/pdf');
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected);
      const head = await call(route + '/', { method: 'HEAD' });
      assert.equal(head.body, null);
      assert.equal(Number(head.headers.get('Content-Length')), expected.length);
    }
    if (expected === pdf) assert.equal((await put()).status, 200);
  }
});

test('failed uploads leave the published file alone', async () => {
  const { put, data, call } = fixture();
  await put();
  for (const [headers, status] of [
    [{ Authorization: '' }, 401], [{ Authorization: 'Bearer ' + 'b'.repeat(64) }, 401],
    [{ 'Content-Type': 'text/html' }, 415], [{ 'Content-Length': 0 }, 411],
    [{ 'Content-Length': 5242881 }, 413], [{ 'Content-Length': 10 }, 400]
  ]) assert.equal((await put(pdf, headers)).status, status);
  assert.equal((await put(Buffer.from('bad file %%EOF'))).status, 400);
  assert.equal((await put(pdf.subarray(0, 1024))).status, 400);
  assert.equal((await call('/resume/download', { method: 'PUT' })).status, 405);
  assert.equal((await call('/resume/other')).status, 404);
  assert.equal(data.size, 1);
  assert.deepEqual(Buffer.from(await (await call()).arrayBuffer()), updated);
});

test('unconfigured or failed storage never reports upload success', async () => {
  const { put, env, call } = fixture();
  env.RESUME_KV.put = () => { throw new Error('quota'); };
  assert.equal((await put()).status, 503);
  delete env.RESUME_TOKEN_SHA256;
  assert.equal((await put()).status, 503);
  env.RESUME_TOKEN_SHA256 = digest;
  delete env.RESUME_KV;
  assert.equal((await put()).status, 503);
  assert.deepEqual(Buffer.from(await (await call()).arrayBuffer()), pdf);
});

test('configuration diagnostics distinguish binding errors without disclosing values', async () => {
  const { env, call, data } = fixture();
  async function check(message) {
    const response = await call('/resume', { method: 'PUT' });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: message });
    assert.equal(data.size, 0);
  }
  env.RESUME_TOKEN_SHA256 = 'RESUME_TOKEN_SHA256=' + digest;
  await check('RESUME_TOKEN_SHA256 includes the variable name');
  env.RESUME_TOKEN_SHA256 = digest.slice(1);
  await check('RESUME_TOKEN_SHA256 must contain exactly 64 characters');
  env.RESUME_TOKEN_SHA256 = 'z' + digest.slice(1);
  await check('RESUME_TOKEN_SHA256 contains non-hex characters');
  env.RESUME_TOKEN_SHA256 = digest;
  env.RESUME_KV = 'portfolio-resume';
  await check('RESUME_KV is not a KV namespace');
  delete env.RESUME_KV;
  delete env.RESUME_TOKEN_SHA256;
  await check('RESUME_KV missing. RESUME_TOKEN_SHA256 missing or empty');
});

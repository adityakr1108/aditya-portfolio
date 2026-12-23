const key = 'aditya-kumar-cv.pdf';
const maxBytes = 5 * 1024 * 1024;
const noCache = { 'Cache-Control': 'no-store' };

function error(status, message) {
  return Response.json({ error: message }, { status, headers: noCache });
}

async function publish(request, env) {
  // Report only fixed configuration labels, never binding values or request headers.
  const issues = [];
  if (!env.RESUME_KV) issues.push('RESUME_KV missing');
  else if (typeof env.RESUME_KV.get !== 'function' || typeof env.RESUME_KV.put !== 'function') {
    issues.push('RESUME_KV is not a KV namespace');
  }
  const expected = typeof env.RESUME_TOKEN_SHA256 === 'string'
    ? env.RESUME_TOKEN_SHA256.trim().toLowerCase() : '';
  if (!expected) issues.push('RESUME_TOKEN_SHA256 missing or empty');
  else if (expected.startsWith('resume_token_sha256=')) issues.push('RESUME_TOKEN_SHA256 includes the variable name');
  else if (expected.length !== 64) issues.push('RESUME_TOKEN_SHA256 must contain exactly 64 characters');
  else if (!/^[a-f0-9]{64}$/.test(expected)) issues.push('RESUME_TOKEN_SHA256 contains non-hex characters');
  if (issues.length) return error(503, issues.join('. '));
  const token = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('Authorization'))?.[1];
  if (!token) return error(401, 'Unauthorized');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  if (hash !== expected) return error(401, 'Unauthorized');

  if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/pdf') {
    return error(415, 'Expected application/pdf.');
  }
  const length = Number(request.headers.get('Content-Length'));
  if (!Number.isSafeInteger(length) || length <= 0) return error(411, 'Expected a PDF with a known size.');
  if (length > maxBytes) return error(413, 'Maximum size is 5 MiB.');
  const bytes = new Uint8Array(await request.arrayBuffer());
  const decoder = new TextDecoder();
  if (bytes.length !== length || !decoder.decode(bytes.subarray(0, 5)).startsWith('%PDF-') ||
      !decoder.decode(bytes.slice(-1024)).trimEnd().endsWith('%%EOF')) {
    return error(400, 'Incomplete or invalid PDF.');
  }
  try {
    await env.RESUME_KV.put(key, bytes);
    return Response.json({ ok: true }, { headers: noCache });
  } catch {
    return error(503, 'Could not save the PDF. Retry later.');
  }
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');
  const download = path === '/resume/download';
  if (!download && path !== '/resume') return error(404, 'Not found');
  if (request.method === 'PUT' && !download) return publish(request, env);
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { Allow: download ? 'GET, HEAD' : 'GET, HEAD, PUT' } });
  }

  let pdf;
  try {
    pdf = await env.RESUME_KV?.get(key, 'arrayBuffer');
  } catch {
    console.warn('Resume storage unavailable. Serving the bundled CV.');
  }
  if (!pdf) {
    const fallback = await env.ASSETS.fetch(new URL('/assets/' + key, url).href);
    if (!fallback.ok || !fallback.headers.get('Content-Type')?.startsWith('application/pdf')) {
      return error(503, 'Resume unavailable.');
    }
    pdf = await fallback.arrayBuffer();
  }
  return new Response(request.method === 'HEAD' ? null : pdf, {
    headers: {
      ...noCache,
      'Content-Type': 'application/pdf',
      'Content-Length': String(pdf.byteLength),
      'Content-Disposition': (download ? 'attachment' : 'inline') + '; filename="Aditya-Kumar-CV.pdf"',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

// Cloudflare Pages Function at POST /api/contact. Only this server reads the key.
// The visitor is carried in reply_to. The verified contact address remains
// both the sender and delivery target, so the private Gmail address never
// appears in browser code or in the Resend request.
const from = 'Aditya Kumar <contact@adityakr1108.tech>';
const to = 'contact@adityakr1108.tech';
const maxBytes = 24 * 1024;
const recent = new Map();

function result(status, headers = {}) {
  return Response.json({ ok: status === 200 }, {
    status, headers: { 'Cache-Control': 'no-store', ...headers }
  });
}

// A small per-isolate burst guard. A site-wide limit belongs at Cloudflare's edge.
function tooFrequent(ip) {
  if (!ip) return false;
  const now = Date.now();
  let bucket = recent.get(ip);
  if (!bucket || bucket.until <= now) {
    if (recent.size >= 2048) recent.delete(recent.keys().next().value);
    bucket = { count: 0, until: now + 60000 };
    recent.set(ip, bucket);
  }
  return ++bucket.count > 4;
}

async function readForm(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0;
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return JSON.parse(await new Blob(chunks).text());
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return result(405, { Allow: 'POST' });
  if (request.headers.get('Origin') !== new URL(request.url).origin) return result(403);
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return result(415);
  if (Number(request.headers.get('Content-Length')) > maxBytes) return result(413);
  const data = await readForm(request).catch(() => null);
  if (!data || data.website || !['name', 'email', 'message', 'attempt'].every(k => typeof data[k] === 'string')) {
    return result(400);
  }
  const name = data.name.trim();
  const email = data.email.trim();
  const message = data.message.trim();
  if (!name || name.length > 90 || /[\u0000-\u001f\u007f]/.test(data.name) ||
      email.length > 254 || /[\u0000-\u001f\u007f]/.test(data.email) ||
      !/^[^\s@<>,:;"\\]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email) ||
      !message || message.length > 4000 || message.includes('\0') ||
      !/^[a-zA-Z0-9-]{12,80}$/.test(data.attempt)) return result(400);

  if (!env.RESEND_API_KEY?.trim()) return result(503);
  if (tooFrequent(request.headers.get('CF-Connecting-IP'))) {
    return result(429, { 'Retry-After': '60' });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + env.RESEND_API_KEY.trim(),
        'Content-Type': 'application/json',
        'Idempotency-Key': 'portfolio/' + data.attempt
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject: 'Portfolio message from ' + name,
        text: 'From: ' + name + '\nEmail: ' + email + '\n\n' + message
      }),
      signal: controller.signal
    });
    if (response.status === 429) return result(429, { 'Retry-After': '60' });
    if (!response.ok) return result(502);
    const sent = await response.json();
    return result(sent?.id ? 200 : 502);
  } catch {
    return result(502);
  } finally {
    clearTimeout(timer);
  }
}

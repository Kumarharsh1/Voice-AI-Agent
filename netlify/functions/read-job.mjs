// Netlify Function: read a public job page and return its text (no API key needed).
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const MAX_BYTES = 500_000, MAX_CHARS = 6000, MAX_HOPS = 3;

function privateIp(ip) {
  if (isIP(ip) === 6) {
    const a = ip.toLowerCase();
    const v4 = a.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4) return privateIp(v4[1]);
    return a === '::' || a === '::1' || a.startsWith('fe80') || a.startsWith('fc') || a.startsWith('fd');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || a >= 224;
}

async function checkUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw Error('That is not a valid link.'); }
  if (!/^https?:$/.test(u.protocol)) throw Error('Use a link that starts with http:// or https://');
  if (u.username || u.password) throw Error('Remove the username and password from the link.');
  if (isIP(u.hostname)) {
    if (privateIp(u.hostname)) throw Error('Local and private links are not allowed.');
  } else {
    let addrs;
    try { addrs = await lookup(u.hostname, { all: true }); } catch { throw Error('Could not find that website.'); }
    if (!addrs.length || addrs.some(x => privateIp(x.address))) throw Error('Local and private links are not allowed.');
  }
  return u;
}

async function readLimited(body) {
  const reader = body.getReader(), chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    chunks.push(value);
    if (size >= MAX_BYTES) { await reader.cancel(); break; }
  }
  const all = new Uint8Array(Math.min(size, MAX_BYTES));
  let off = 0;
  for (const c of chunks) {
    if (off + c.length > MAX_BYTES) { all.set(c.subarray(0, MAX_BYTES - off), off); break; }
    all.set(c, off); off += c.length;
  }
  return new TextDecoder('utf-8').decode(all);
}

function htmlToText(html) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '')
    .replace(/\s+/g, ' ').trim().slice(0, 200);
  const text = html
    .replace(/<(script|style|noscript|svg|template)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(amp|lt|gt|quot|#39|nbsp|ndash|mdash|rsquo|lsquo|ldquo|rdquo);/gi, (m, n) => ({
      amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ', ndash: '–', mdash: '—',
      rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
    })[n.toLowerCase()] || ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff)))
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  return { title, text };
}

async function fetchPage(raw, hop = 0) {
  const u = await checkUrl(raw);
  let res;
  try {
    res = await fetch(u, {
      redirect: 'manual',
      signal: AbortSignal.timeout(9000),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; CallCoach/1.0)', accept: 'text/html,application/xhtml+xml,text/plain;q=0.9' },
    });
  } catch { throw Error('Could not open that link. Check the address or try again.'); }
  if (res.status >= 300 && res.status < 400) {
    const next = res.headers.get('location');
    if (!next || hop >= MAX_HOPS) throw Error('That link redirects too many times.');
    return fetchPage(new URL(next, u).href, hop + 1);
  }
  if (!res.ok) throw Error(`That page returned an error (${res.status}). It may need a login.`);
  const type = res.headers.get('content-type') || '';
  if (type && !/text\/html|application\/xhtml\+xml|text\/plain/i.test(type)) throw Error('That link is not a normal web page.');
  const body = await readLimited(res.body);
  const { title, text } = /text\/plain/i.test(type) ? { title: '', text: body.trim() } : htmlToText(body);
  if (text.length < 40) throw Error('No readable text found on that page. It may need a login.');
  return { title, text: text.slice(0, MAX_CHARS), url: u.href };
}

const json = (obj, status) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=1800' },
});

export default async (req) => {
  const raw = new URL(req.url).searchParams.get('url')?.trim();
  if (!raw) return json({ error: 'Missing link.' }, 400);
  try {
    return json(await fetchPage(raw), 200);
  } catch (e) {
    return json({ error: e.message || 'Could not read that link.' }, 400);
  }
};

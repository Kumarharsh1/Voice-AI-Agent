// Netlify Function: pass-through to xAI (Grok), used only if the browser cannot call xAI directly.
// The visitor's own key is forwarded once. It is never stored or logged.
export default async (req) => {
  const json = (obj, status) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  const origin = req.headers.get('origin');
  if (req.method !== 'POST' || (origin && new URL(origin).host !== new URL(req.url).host)) return json({ error: { message: 'Not allowed.' } }, 403);
  const auth = req.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return json({ error: { message: 'Missing key.' } }, 401);
  const body = await req.text();
  if (body.length > 100_000) return json({ error: { message: 'Request is too big.' } }, 413);
  try {
    const path = new URL(req.url).searchParams.get('path') === 'models' ? 'models' : 'chat/completions';
    const r = await fetch('https://api.x.ai/v1/' + path, {
      method: path === 'models' ? 'GET' : 'POST',
      headers: { authorization: auth, 'content-type': 'application/json' },
      body: path === 'models' ? undefined : body,
      signal: AbortSignal.timeout(25000),
    });
    return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  } catch {
    return json({ error: { message: 'Could not reach xAI.' } }, 502);
  }
};

export const config = { rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain'] } };

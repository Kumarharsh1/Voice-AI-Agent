// Netlify Function: uses the site owner's GEMINI_API_KEY without ever sending it to the browser.
// - "token"  : one-time Gemini Live token, with the scene prompt locked in by the server
// - "report" : coach feedback      - "price" : live price search
// Only these three fixed jobs exist, so the key cannot be used as a free general proxy.
import { getStore } from '@netlify/blobs';
import { SCENES, TOOLS, systemText, reportPrompt, pricePrompt } from '../../lib/scenes.js';

const API = 'https://generativelanguage.googleapis.com/v1beta/';
const TEXT_MODELS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const SEARCH_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-latest'];
const LIVE_PREFER = ['gemini-4-live', 'gemini-3.8-live', 'gemini-live-1'];

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
class Fail extends Error { constructor(msg, status = 502) { super(msg); this.status = status; } }

async function google(path, key, body) {
  const r = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-goog-api-key': key, ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (r.status === 429) throw new Fail('The shared AI quota is used up for now.', 429);
  console.error('Gemini error', r.status, j.error?.status, j.error?.message);
  throw new Fail('The shared AI key is not working right now.', r.status === 404 ? 404 : 502);
}

async function generate(models, key, body) {
  let last;
  for (const m of models) {
    try {
      const j = await google(`models/${m}:generateContent`, key, body);
      const c = j.candidates?.[0];
      const text = (c?.content?.parts || []).map(p => p.text || '').join('').trim();
      if (text) return { text, meta: c.groundingMetadata };
      last = new Fail('The AI returned no answer.');
    } catch (e) { last = e; }
  }
  throw last;
}

async function liveModel(key) {
  if (process.env.GEMINI_LIVE_MODEL) return 'models/' + process.env.GEMINI_LIVE_MODEL.replace('models/', '');
  const { models = [] } = await google('models?pageSize=1000', key);
  const live = models.filter(m => m.supportedGenerationMethods?.includes('bidiGenerateContent') && !/transcribe|translate|duplex/.test(m.name)).map(m => m.name);
  const pick = LIVE_PREFER.map(p => 'models/' + p).find(p => live.includes(p)) || live[0];
  if (!pick) throw new Fail('No live voice model is available for the shared key.');
  return pick;
}

// Optional safety net for your quota: set MAX_DAILY_CALLS in Netlify (default 200).
async function countCall() {
  const max = Number(process.env.MAX_DAILY_CALLS || 200);
  try {
    const store = getStore({ name: 'ai-usage', consistency: 'strong' });
    const day = new Date().toISOString().slice(0, 10);
    const used = Number(await store.get(day)) || 0;
    if (used >= max) throw new Fail("Today's shared calls are used up.", 429);
    await store.set(day, String(used + 1));
  } catch (e) { if (e instanceof Fail) throw e; console.error('usage counter:', e.message); }
}

async function token(o, key) {
  if (!Object.hasOwn(SCENES, o.scene)) throw new Fail('Unknown scene.', 400);
  const setup = {
    model: await liveModel(key),
    generationConfig: { responseModalities: ['AUDIO'] },
    inputAudioTranscription: {}, outputAudioTranscription: {},
    systemInstruction: { parts: [{ text: systemText(o) }] },
    ...(TOOLS[o.scene] && { tools: [{ functionDeclarations: TOOLS[o.scene] }] }),
  };
  const at = ms => new Date(Date.now() + ms).toISOString();
  const t = await google('auth_tokens', key, { uses: 1, expireTime: at(15 * 60000), newSessionExpireTime: at(60000), bidiGenerateContentSetup: setup });
  return { token: t.name, setup };
}

export default async (req) => {
  const key = process.env.GEMINI_API_KEY;
  if (req.method === 'GET') return json({ ready: !!key });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  // Browsers send Origin on POST: refuse other websites.
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(req.url).host) return json({ error: 'Not allowed.' }, 403);
  if (!key) return json({ error: 'No shared key is set up on this site.' }, 503);
  try {
    const raw = await req.text();
    if (raw.length > 100_000) throw new Fail('Request is too big.', 413);
    let o;
    try { o = JSON.parse(raw); } catch { throw new Fail('Bad request.', 400); }
    await countCall();
    if (o.action === 'token') return json(await token(o, key));
    if (o.action === 'report') {
      if (!Array.isArray(o.turns) || !o.turns.some(t => t?.who === 'you')) throw new Fail('No speech to review.', 400);
      const { text } = await generate(TEXT_MODELS, key, { contents: [{ parts: [{ text: reportPrompt(o.turns, o) }] }], generationConfig: { responseMimeType: 'application/json' } });
      return json({ text });
    }
    if (o.action === 'price') {
      if (!String(o.query || '').trim()) throw new Fail('No product name.', 400);
      const { text, meta } = await generate(SEARCH_MODELS, key, { contents: [{ parts: [{ text: pricePrompt(o.query) }] }], tools: [{ google_search: {} }] });
      return json({ text, meta });
    }
    throw new Fail('Unknown action.', 400);
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    return json({ error: e instanceof Fail ? e.message : 'The AI service failed.' }, e.status || 500);
  }
};

export const config = { rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };

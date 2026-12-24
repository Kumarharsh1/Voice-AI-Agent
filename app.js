import { CLINIC, DOCTORS, doctorId, TIMES, istToday, dateError, isClosed, cleanBooking, freeSlots, newId } from './lib/clinic.js';
import { SCENES, LANGUAGES, LEVELS, ROUNDS, TOOLS, systemText, reportPrompt, pricePrompt } from './lib/scenes.js';
import { GOOGLE, ApiError, isQuota, readJson, liveCall, turnCall, chat, pickChatModel } from './js/engines.js';
import { mascot } from './js/mascot.js';

const $ = id => document.getElementById(id);
const AI = '/.netlify/functions/ai';
const readLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

let scene = 'hr', engine = null, session = null, turns = [], speech = 0, timer, clock, lastPrice = null;
let shared = false; // does this site have a backend key?

// ---------- keys (kept in this tab only) ----------
const userKey = () => $('key').value.trim();
const provider = () => $('provider').value;
const KEYS = {
  gemini: ['https://aistudio.google.com/apikey', 'Get a Gemini key', 'Real voice to voice with interruption. Sent only to Google.'],
  groq: ['https://console.groq.com/keys', 'Get a Groq key', 'Whisper hears you, the browser voice replies. Sent only to Groq.'],
  grok: ['https://console.x.ai', 'Get a Grok (xAI) key', 'Needs Chrome or Edge. Sent to xAI; if your browser blocks that, it is passed through this site once and not stored.'],
};
function saveKey() { try { sessionStorage.setItem('cc_key', JSON.stringify([provider(), userKey()])); } catch {} badge(); }
function syncProvider() {
  const [url, label, hint] = KEYS[provider()];
  $('keylink').href = url; $('keylink').textContent = label; $('keyhint').textContent = hint;
}
function badge() {
  const mine = userKey();
  $('badge').textContent = mine ? 'Using your ' + provider() + ' key' : shared ? 'Free shared AI is ready' : 'Add your API key to start';
  $('badge').className = 'badge ' + (mine || shared ? 'ok' : 'warn');
}
function warn(message) {
  $('alerttext').textContent = userKey()
    ? `Your ${provider()} key hit a limit or has no quota. Wait a little, or switch to another key. (${message})`
    : `AI quota exceeded or unavailable. Add your own Gemini, Groq or Grok key below to keep practising. (${message})`;
  $('alert').hidden = false; $('keybox').open = true;
}
function toast(text, ms = 5000) {
  $('note').textContent = text; $('note').hidden = !text;
  clearTimeout(timer);
  if (text && ms) timer = setTimeout(() => { $('note').hidden = true; }, ms);
}

// ---------- setup screen ----------
function pick(id) {
  scene = id;
  const s = SCENES[id];
  document.documentElement.style.setProperty('--accent', s.color);
  document.querySelectorAll('.scene').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
  $('hero').innerHTML = $('face').innerHTML = mascot(s);
  $('bubble').textContent = s.hint;
  $('hrbox').hidden = id !== 'hr';
  $('clinicbox').hidden = id !== 'clinic';
  $('shopbox').hidden = id !== 'shopping';
}
function options(select, entries, value) {
  for (const [v, label] of entries) select.add(new Option(label, v));
  select.value = value;
}
const params = job => ({
  scene, lang: $('lang').value, reportLang: $('reportlang').value,
  role: $('role').value, company: $('company').value, level: $('level').value, round: $('round').value,
  resume: scene === 'hr' ? $('resume').value : '', job: job || '', doctor: $('doctor').value,
});

// ---------- clinic bookings: Netlify Function first, this browser as fallback ----------
const MINE = 'cc_my_bookings', LSLOTS = 'cc_local_slots';
const slotId = (doc, d, t) => (doc === 'general' ? '' : doc + '|') + d + '|' + t;
function localClinic(action, data) {
  const map = readLS(LSLOTS, {});
  if (action === 'slots') {
    const e = dateError(data.date); if (e) return { error: e };
    const booked = TIMES.filter(t => map[slotId(data.doctor, data.date, t)]), closed = isClosed(data.date);
    return { date: data.date, closed, available: closed ? [] : freeSlots(booked), booked, doctor: DOCTORS[data.doctor] };
  }
  if (action === 'book') {
    const c = cleanBooking(data); if (c.error) return c;
    const v = c.value, k = slotId(v.doctorId, v.date, v.time);
    if (map[k]) return { error: 'That slot is already booked. Please choose another time.' };
    const booking = { id: newId(), ...v, clinic: CLINIC, doctor: DOCTORS[v.doctorId] };
    map[k] = booking.id; writeLS(LSLOTS, map);
    return { ok: true, booking };
  }
  let found = false;
  for (const k of Object.keys(map)) if (map[k] === data.id) { delete map[k]; found = true; }
  writeLS(LSLOTS, map);
  return found ? { ok: true } : { error: 'Booking not found. It may be already cancelled.' };
}
async function clinicApi(action, data) {
  const base = '/.netlify/functions/bookings';
  try {
    const r = action === 'slots'
      ? await fetch(`${base}?date=${encodeURIComponent(data.date)}&doctor=${data.doctor}`)
      : await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, ...data }) });
    const j = await r.json();
    if (j && (j.error || j.ok || Array.isArray(j.available))) return j;
  } catch {}
  return localClinic(action, data);
}
function renderBookings() {
  const list = readLS(MINE, []), box = $('mybookings');
  box.textContent = list.length ? '' : 'No bookings yet.';
  for (const b of list) {
    const d = el('div', 'bk'), c = el('button', 'small', 'Cancel'), info = el('span', '', `${b.doctor} · ${b.id}`);
    c.type = 'button';
    c.onclick = async () => {
      c.disabled = true;
      const r = await clinicApi('cancel', { id: b.id });
      if (r.error) { info.textContent = r.error; c.disabled = false; return; }
      writeLS(MINE, readLS(MINE, []).filter(x => x.id !== b.id)); renderBookings();
    };
    d.append(el('b', '', `${b.date} at ${b.time}`), info, c); box.append(d);
  }
}

// ---------- live price lookup (Gemini only) ----------
async function priceSearch(query) {
  query = String(query || '').trim().slice(0, 120);
  if (!query) return { error: 'No product name was given.' };
  $('prices').hidden = false; $('priceout').textContent = `Checking live prices for "${query}"…`;
  try {
    let text, meta;
    if (!userKey() && shared) {
      ({ text, meta } = await sharedApi({ action: 'price', query }));
    } else if (provider() === 'gemini' && userKey()) {
      let last;
      for (const model of ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-latest']) {
        try {
          const j = await gemini(model, { contents: [{ parts: [{ text: pricePrompt(query) }] }], tools: [{ google_search: {} }] });
          const c = j.candidates?.[0];
          text = (c?.content?.parts || []).map(p => p.text || '').join('').trim(); meta = c?.groundingMetadata;
          if (text) break;
        } catch (e) { last = e; }
      }
      if (!text) throw last || Error('No answer.');
    } else throw Error('Live prices need a Gemini key.');
    lastPrice = { query, text, meta };
    renderPrice($('priceout'), lastPrice);
    return { ok: true, text };
  } catch (e) {
    if (e.quota) warn(e.message);
    $('priceout').textContent = 'Could not check live prices. ' + e.message;
    return { error: e.message };
  }
}
function renderPrice(box, r) {
  box.textContent = '';
  box.append(el('div', 'pres', r.text));
  const src = el('p', 'src', 'Sources: ');
  for (const c of r.meta?.groundingChunks || []) {
    if (!/^https?:/.test(c.web?.uri)) continue;
    const a = el('a', '', c.web.title || 'link'); a.href = c.web.uri; a.target = '_blank'; a.rel = 'noopener';
    src.append(a, ' ');
  }
  if (src.querySelector('a')) box.append(src);
  if (r.meta?.searchEntryPoint?.renderedContent) {
    const f = el('iframe', 'gsearch'); f.title = 'Google Search suggestions';
    f.sandbox = 'allow-popups allow-popups-to-escape-sandbox';
    f.srcdoc = '<base target="_blank">' + r.meta.searchEntryPoint.renderedContent; box.append(f);
  }
}

// ---------- tools the caller can use ----------
async function runTool(name, args) {
  try {
    if (name === 'check_slots') {
      const r = await clinicApi('slots', { date: String(args.date || '').trim(), doctor: doctorId($('doctor').value) });
      return r.error ? { ok: false, error: r.error } : { ok: true, date: r.date, doctor: r.doctor, closed: !!r.closed, available: r.available };
    }
    if (name === 'book_appointment') {
      const r = await clinicApi('book', { name: args.patient_name ?? args.name, phone: args.phone, date: args.date, time: args.time, reason: args.reason || '', doctorId: $('doctor').value });
      if (r.error) return { ok: false, error: r.error };
      const b = r.booking;
      writeLS(MINE, [{ id: b.id, date: b.date, time: b.time, doctor: b.doctor }, ...readLS(MINE, [])]); renderBookings();
      toast(`Booked: ${b.date} at ${b.time} · ${b.id}`, 7000);
      return { ok: true, booking_id: b.id, date: b.date, time: b.time, doctor: b.doctor };
    }
    if (name === 'find_lowest_price') {
      const r = await priceSearch(args.query);
      return r.error ? { ok: false, error: r.error } : { ok: true, result: r.text.slice(0, 2500) };
    }
    return { ok: false, error: 'Unknown tool.' };
  } catch (e) { return { ok: false, error: e.message || 'Tool failed.' }; }
}

// ---------- AI requests ----------
async function sharedApi(body) {
  return readJson(await fetch(AI, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
}
async function gemini(model, body) {
  return readJson(await fetch(`${GOOGLE}v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': userKey() }, body: JSON.stringify(body) }));
}
async function ownLiveModel() {
  const j = await readJson(await fetch(GOOGLE + 'v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': userKey() } }));
  const live = j.models.filter(m => m.supportedGenerationMethods?.includes('bidiGenerateContent') && !/transcribe|translate|duplex/.test(m.name)).map(m => m.name);
  const pick = ['gemini-4-live', 'gemini-3.8-live', 'gemini-live-1'].map(n => 'models/' + n).find(n => live.includes(n)) || live[0];
  if (!pick) throw new ApiError('This key has no live voice model.');
  return pick;
}

// ---------- the call ----------
const ui = {
  tool: runTool,
  status: t => { $('status').textContent = t; },
  add(who, text) { // transcripts arrive in pieces
    let t = turns.at(-1);
    if (!t || t.who !== who || session.turnBased) {
      t = { who, text: '', el: el('div', who) }; $('log').append(t.el); turns.push(t);
    }
    t.text += text; t.el.textContent = t.text; $('log').scrollTop = $('log').scrollHeight;
  },
  level(vol, secs, mine) {
    $('stage').style.setProperty('--v', Math.min(vol * 6, 1).toFixed(2));
    if (mine) speech += secs; // mine = the user's voice was heard
  },
  talking(on, vol = 0) {
    $('stage').classList.toggle('talking', on);
    if (on) $('stage').style.setProperty('--v', Math.min(.2 + vol * 4, 1).toFixed(2));
  },
  fail(e) {
    const had = turns.length;
    hangUp();
    if (e.quota || isQuota(e.message, e.status)) warn(e.message);
    else { $('alerttext').textContent = e.message; $('alert').hidden = false; if (!userKey()) $('keybox').open = true; }
    if (had) review(); else show('setup');
  },
};
function show(which) {
  for (const id of ['setup', 'call', 'report']) $(id).hidden = id !== which;
  document.body.classList.toggle('oncall', which === 'call');
  scrollTo({ top: 0, behavior: 'smooth' });
}
function hangUp() {
  engine?.stop(); engine = null; clearInterval(clock); toast('');
  ui.talking(false); $('start').disabled = false;
}

async function start() {
  const key = userKey(), prov = key ? provider() : 'gemini';
  $('alert').hidden = true;
  if (!key && !shared) { $('keybox').open = true; $('key').focus(); return toast('Paste an API key first.'); }
  if (scene === 'shopping' && prov !== 'gemini') return toast('Price finder needs a Gemini key.');
  $('start').disabled = true;
  turns = []; speech = 0; lastPrice = null;
  $('log').textContent = ''; $('priceout').textContent = ''; $('prices').hidden = true;
  try {
    let job = '';
    const link = scene === 'hr' ? $('job').value.trim() : '';
    if (link) {
      $('jobmsg').hidden = false; $('jobmsg').textContent = 'Reading the job link…';
      try {
        const r = await readJson(await fetch('/.netlify/functions/read-job?url=' + encodeURIComponent(link)));
        job = r.text; $('jobmsg').textContent = 'Job link read: ' + (r.title || link).slice(0, 80);
      } catch (e) {
        $('jobmsg').textContent = `Job link failed: ${e.message}. Clear the link, or paste the job text into the resume box.`;
        $('start').disabled = false; return;
      }
    }
    const o = params(job);
    session = { ...o, provider: prov, turnBased: prov !== 'gemini' };
    show('call'); ui.status('Ringing…'); $('timer').textContent = '00:00';
    if (prov !== 'gemini') {
      engine = turnCall({ provider: prov, key, system: systemText(o), scene, lang: o.lang, headphones: $('headphones').checked }, ui);
    } else if (key) {
      const setup = {
        model: await ownLiveModel(), generationConfig: { responseModalities: ['AUDIO'] },
        inputAudioTranscription: {}, outputAudioTranscription: {},
        systemInstruction: { parts: [{ text: systemText(o) }] },
        ...(TOOLS[scene] && { tools: [{ functionDeclarations: TOOLS[scene] }] }),
      };
      engine = liveCall({ key, setup }, ui);
    } else {
      engine = liveCall(await sharedApi({ action: 'token', ...o }), ui);
    }
    const t0 = Date.now();
    clock = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); $('timer').textContent = [s / 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':'); }, 500);
    await engine.start();
  } catch (e) { ui.fail(e); }
}

// ---------- report ----------
const FILLERS = {
  en: /\b(um+|uh+|erm+|hmm+|you know|i mean|basically|actually|like)\b/gi,
  hi: /(?<![\p{L}\p{M}])(matlab|मतलब|um+|अं+|वो ना)(?![\p{L}\p{M}])/giu,
  fr: /(?<!\p{L})(euh+|ben|du coup|genre)(?!\p{L})/giu, it: /(?<!\p{L})(ehm+|cioè|tipo|allora)(?!\p{L})/giu,
  de: /(?<!\p{L})(äh+|ähm+|halt|sozusagen)(?!\p{L})/giu, es: /(?<!\p{L})(eh+|este|o sea|pues)(?!\p{L})/giu,
  ja: /(えーと|えっと|あのー|まあ)/g,
};
async function review() {
  show('report');
  const out = $('reportbody'); out.textContent = '';
  const mine = turns.filter(t => t.who === 'you').map(t => t.text).join(' ').trim();
  if (!mine) { out.append(el('p', '', 'No speech was picked up. Check your microphone and call again.')); return; }
  const code = session.lang.slice(0, 2), chars = code === 'ja' || code === 'zh';
  const count = chars ? mine.replace(/[\s\p{P}]/gu, '').length : mine.split(/\s+/).length;
  const stats = el('div', 'stats');
  for (const [v, k] of [
    [count, chars ? 'characters spoken' : 'words spoken'],
    [speech > 3 ? Math.round(count / speech * 60) : '–', (chars ? 'characters' : 'words') + ' per minute (estimate)'],
    [FILLERS[code] ? (mine.match(FILLERS[code]) || []).length : '–', 'possible filler words'],
  ]) { const s = el('span'); s.append(el('b', '', v), k); stats.append(s); }
  out.append(stats);
  if (lastPrice) { const box = el('div'); renderPrice(box, lastPrice); out.append(el('h3', '', 'Price check: ' + lastPrice.query), box); }
  const wait = el('p', 'loading', 'Your coach is writing feedback'); out.append(wait);
  try {
    const prompt = reportPrompt(turns, session);
    let text;
    if (!userKey() && shared) ({ text } = await sharedApi({ action: 'report', turns: turns.map(({ who, text }) => ({ who, text })), lang: session.lang, reportLang: $('reportlang').value }));
    else if (provider() === 'gemini') {
      const j = await gemini('gemini-flash-latest', { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } });
      text = j.candidates[0].content.parts.map(p => p.text || '').join('');
    } else {
      text = (await chat(provider(), userKey(), await pickChatModel(provider(), userKey()), [{ role: 'user', content: prompt }])).content;
    }
    wait.remove(); renderReport(out, text);
  } catch (e) {
    if (e.quota) warn(e.message);
    wait.className = ''; wait.textContent = 'Feedback failed: ' + e.message + ' ';
    const b = el('button', 'small', 'Try again'); b.onclick = review; wait.append(b);
  }
}
function renderReport(out, text) {
  let r;
  try { r = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { out.append(el('div', 'pres', text)); return; }
  const score = Math.max(0, Math.min(10, Number(r.score) || 0));
  const ring = el('div', 'ring'); ring.style.setProperty('--p', score * 10);
  ring.append(el('b', '', score), el('small', '', 'out of 10'));
  out.prepend(ring);
  if (r.summary) out.append(el('p', '', r.summary));
  const section = (title, items, draw) => {
    if (!Array.isArray(items) || !items.length) return;
    out.append(el('h3', '', title));
    items.forEach((x, i) => { const c = el('div', 'fb'); c.style.animationDelay = i * .12 + 's'; draw(c, x); out.append(c); });
  };
  section('💪 Strengths', r.strengths, (c, s) => c.append(String(s)));
  section('✨ Say it better', r.better, (c, x) => c.append(el('s', '', x.you), el('strong', '', x.better)));
  section('📚 Grammar mini lesson', r.grammar, (c, x) => c.append(el('s', '', x.mistake), el('strong', '', x.fix), el('small', '', x.rule)));
  writeLS('cc_history', [{ date: istToday(), scene: session.scene, lang: session.lang, score }, ...readLS('cc_history', [])].slice(0, 20));
  renderHistory();
  if (score >= 7) confetti();
}
function renderHistory() {
  const list = readLS('cc_history', []);
  $('history').hidden = !list.length;
  $('bars').textContent = '';
  for (const h of list.slice(0, 12).reverse()) {
    const b = el('div', 'bar'); b.style.height = 8 + h.score * 9 + 'px';
    b.title = `${h.date} · ${SCENES[h.scene]?.name} · ${LANGUAGES[h.lang]?.name} · ${h.score}/10`;
    b.append(el('span', '', h.score)); $('bars').append(b);
  }
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 70; i++) {
    const c = el('i', 'confetti');
    c.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${Math.random() * 360} 90% 62%);animation-delay:${Math.random()}s`;
    document.body.append(c); setTimeout(() => c.remove(), 4000);
  }
}

// ---------- resume ----------
async function readResume(file) {
  if (file.size > 5 * 1024 * 1024) throw Error('File is too big (max 5 MB)');
  const name = file.name.toLowerCase();
  if (/\.(txt|md|markdown|text)$/.test(name) || file.type.startsWith('text/')) return file.text();
  if (!/\.pdf$/.test(name)) throw Error('Unsupported file type');
  const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  let out = '';
  for (let i = 1; i <= Math.min(doc.numPages, 6); i++) out += (await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' ') + '\n';
  return out;
}

// ---------- wire up ----------
for (const [id, s] of Object.entries(SCENES)) {
  const b = el('button', 'scene'); b.type = 'button'; b.dataset.id = id; b.style.setProperty('--c', s.color);
  b.append(el('i', '', s.icon), el('b', '', s.name), el('small', '', s.hint));
  b.onclick = () => pick(id); $('scenes').append(b);
}
const langs = Object.entries(LANGUAGES).map(([k, v]) => [k, v.name]);
options($('lang'), langs, readLS('cc_lang', 'en-IN'));
options($('reportlang'), langs, 'en-IN');
options($('level'), Object.entries(LEVELS).map(([k, v]) => [k, v[0]]), 'fresher');
options($('round'), Object.entries(ROUNDS).map(([k, v]) => [k, v[0]]), 'hr');
options($('doctor'), Object.entries(DOCTORS), 'general');
try { const [p, k] = JSON.parse(sessionStorage.getItem('cc_key')); $('provider').value = p; $('key').value = k; } catch {}
$('lang').onchange = () => writeLS('cc_lang', $('lang').value);
$('provider').onchange = () => { $('key').value = ''; syncProvider(); saveKey(); };
$('key').oninput = () => { $('alert').hidden = true; saveKey(); };
$('forget').onclick = () => { $('key').value = ''; saveKey(); };
$('start').onclick = start;
$('end').onclick = () => { hangUp(); review(); };
$('face').onclick = () => { engine?.interrupt(); ui.talking(false); };
$('again').onclick = () => show('setup');
$('resumefile').onchange = async () => {
  const f = $('resumefile').files[0]; if (!f) return;
  $('resumemsg').hidden = false; $('resumemsg').textContent = `Reading ${f.name}…`;
  try {
    const text = (await readResume(f)).trim();
    if (!text) throw Error('No text found in the file');
    $('resume').value = text.slice(0, 8000);
    $('resumemsg').textContent = `Resume loaded: ${f.name}. You can edit it above.`;
  } catch (e) { $('resumemsg').textContent = `Could not read that file: ${e.message}. Use .txt, .md or a text PDF.`; }
};
syncProvider(); pick('hr'); renderBookings(); renderHistory(); badge();
fetch(AI).then(r => r.json()).then(j => { shared = j.ready === true; }).catch(() => {}).finally(() => { badge(); if (!shared && !userKey()) $('keybox').open = true; });

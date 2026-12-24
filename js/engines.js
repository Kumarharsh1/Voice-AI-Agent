// Two ways to run a call:
//  liveCall : Gemini Live (real voice to voice, interrupt any time)
//  turnCall : Groq or Grok (listen -> transcribe -> reply -> speak with the browser voice)
import { TOOLS } from '../lib/scenes.js';

export const GOOGLE = 'https://generativelanguage.googleapis.com/';
const GROQ = 'https://api.groq.com/openai/v1/';
const XAI = 'https://api.x.ai/v1/';

export class ApiError extends Error {
  constructor(msg, status = 0) { super(msg); this.status = status; this.quota = isQuota(msg, status); }
}
export const isQuota = (msg, status) => status === 429 || /quota|resource.?exhausted|rate.?limit|too many requests|insufficient|credits|used up/i.test(msg || '');

export async function readJson(res) {
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(j.error?.message || j.error || `HTTP ${res.status}`, res.status);
  return j;
}

const MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const rms = d => Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length);

async function openMic(rate, onChunk) {
  const stream = await navigator.mediaDevices.getUserMedia(MIC);
  const ctx = new AudioContext(rate ? { sampleRate: rate } : {});
  const code = `registerProcessor('m',class extends AudioWorkletProcessor{b=[];process([[c]]){if(c){this.b.push(...c);if(this.b.length>=sampleRate/10){this.port.postMessage(this.b.splice(0))}}return true}})`;
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  const node = new AudioWorkletNode(ctx, 'm');
  ctx.createMediaStreamSource(stream).connect(node);
  node.port.onmessage = ({ data }) => onChunk(data, ctx.sampleRate);
  return () => { node.port.onmessage = null; stream.getTracks().forEach(t => t.stop()); ctx.close(); };
}

// ---------- Gemini Live ----------
// cfg: { key } (visitor's key) or { token } (from the site backend), plus { setup }.
export function liveCall(cfg, ui) {
  let ws, closeMic, out, playAt = 0, sources = [], dead = false;
  const hush = () => { sources.forEach(s => s.stop()); sources = []; playAt = 0; };
  const send = o => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };

  function play(data) {
    const pcm = new Int16Array(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer);
    const a = out.createBuffer(1, pcm.length, 24000);
    a.getChannelData(0).set(Float32Array.from(pcm, v => v / 32768));
    const s = out.createBufferSource();
    s.buffer = a; s.connect(out.destination);
    playAt = Math.max(playAt, out.currentTime); s.start(playAt); playAt += a.duration;
    sources.push(s); ui.talking(true, rms(a.getChannelData(0)));
    s.onended = () => { sources = sources.filter(x => x !== s); if (!sources.length) ui.talking(false); };
  }

  function start() {
    out = new AudioContext();
    const base = GOOGLE.replace('https', 'wss') + 'ws/google.ai.generativelanguage.v1beta.GenerativeService.';
    ws = new WebSocket(base + (cfg.token
      ? 'BidiGenerateContentConstrained?access_token=' + encodeURIComponent(cfg.token)
      : 'BidiGenerateContent?key=' + encodeURIComponent(cfg.key)));
    ws.onopen = () => send({ setup: cfg.setup });
    ws.onmessage = async e => {
      const m = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text());
      if (dead) return;
      if (m.toolCall) {
        const responses = [];
        for (const fc of m.toolCall.functionCalls || []) {
          responses.push({ id: fc.id, name: fc.name, response: { result: await ui.tool(fc.name, fc.args || {}) } });
        }
        return send({ toolResponse: { functionResponses: responses } });
      }
      if (m.setupComplete) {
        try {
          const stop = await openMic(16000, data => {
            const vol = rms(data);
            ui.level(vol, data.length / 16000, !sources.length && vol > .02);
            send({ realtimeInput: { audio: { data: b64(Int16Array.from(data, v => Math.max(-1, Math.min(1, v)) * 32767).buffer), mimeType: 'audio/pcm;rate=16000' } } });
          });
          if (dead) return stop();
          closeMic = stop;
        } catch (err) { return ui.fail(err); }
        ui.status('Connected. Just speak. You can interrupt at any time.');
        send({ realtimeInput: { text: 'The call has connected. Greet me and begin.' } });
      }
      const c = m.serverContent;
      if (!c) return;
      if (c.interrupted) { hush(); ui.talking(false); }
      if (c.inputTranscription?.text) ui.add('you', c.inputTranscription.text);
      if (c.outputTranscription?.text) ui.add('them', c.outputTranscription.text);
      c.modelTurn?.parts?.forEach(p => p.inlineData && play(p.inlineData.data));
    };
    ws.onclose = e => { if (!dead) ui.fail(new ApiError('Call dropped. ' + (e.reason || 'Check the key and limits.'))); };
  }

  return {
    start, interrupt: hush,
    stop() { dead = true; if (ws) { ws.onclose = null; ws.close(); } closeMic?.(); hush(); out?.close(); },
  };
}

// ---------- Groq / Grok (OpenAI-style chat) ----------
let relay = false; // becomes true if xAI blocks direct browser calls
async function xai(path, key, body) {
  const opts = { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: body && JSON.stringify(body) };
  if (!relay) {
    try { return await readJson(await fetch(XAI + path, opts)); }
    catch (e) { if (e instanceof ApiError) throw e; relay = true; }
  }
  return readJson(await fetch('/.netlify/functions/relay?path=' + (path === 'models' ? 'models' : 'chat'), { ...opts, method: 'POST' }));
}
const groq = async (path, key, init = {}) => readJson(await fetch(GROQ + path, { ...init, headers: { authorization: 'Bearer ' + key, ...init.headers } }));

export async function pickChatModel(provider, key) {
  const { data = [] } = provider === 'groq' ? await groq('models', key) : await xai('models', key);
  const ids = data.map(m => m.id);
  const prefer = provider === 'groq' ? ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'] : ['grok-4-fast', 'grok-4', 'grok-3-mini'];
  const pick = prefer.find(p => ids.includes(p)) ||
    ids.find(id => (provider === 'groq' ? /gpt-oss|llama|qwen/ : /^grok/).test(id) && !/guard|safeguard|whisper|orpheus|image|imagine|video|voice|tts|stt|embed/i.test(id));
  if (!pick) throw new ApiError('This key has no chat model.');
  return pick;
}

export async function chat(provider, key, model, messages, extra = {}) {
  const body = { model, messages, ...extra };
  const j = provider === 'groq'
    ? await groq('chat/completions', key, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    : await xai('chat/completions', key, body);
  return j.choices[0].message;
}

const lower = s => ({ ...s, type: s.type.toLowerCase(), ...(s.properties && { properties: Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, lower(v)])) }) });

function wav(chunks, rate) {
  const n = chunks.reduce((s, c) => s + c.length, 0);
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
  let o = 44;
  for (const c of chunks) for (const x of c) { v.setInt16(o, Math.max(-1, Math.min(1, x)) * 32767, true); o += 2; }
  return new Blob([v], { type: 'audio/wav' });
}

// cfg: { provider, key, system, scene, lang, headphones }
export function turnCall(cfg, ui) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const msgs = [{ role: 'system', content: cfg.system }];
  const tools = TOOLS[cfg.scene]?.map(t => ({ type: 'function', function: { ...t, parameters: lower(t.parameters) } }));
  let model, closeMic, rec, dead = false, busy = true, speaking = false, done = null;

  function say(text) {
    return new Promise(resolve => {
      const synth = window.speechSynthesis;
      if (!synth || dead) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = cfg.lang;
      const voices = synth.getVoices();
      u.voice = voices.find(v => v.lang.replace('_', '-') === cfg.lang) || voices.find(v => v.lang.startsWith(cfg.lang.slice(0, 2))) || null;
      if (voices.length && !u.voice) ui.status('Your device has no voice for this language. Read the text on screen.');
      let timer;
      done = () => { clearTimeout(timer); clearInterval(anim); speaking = false; done = null; ui.talking(false); resolve(); };
      const anim = setInterval(() => ui.talking(true, Math.random() * .2), 150);
      timer = setTimeout(() => done?.(), 4000 + text.length * 130); // some browsers never fire "end"
      u.onend = u.onerror = () => done?.();
      speaking = true; synth.cancel(); synth.speak(u);
    });
  }
  const interrupt = () => { window.speechSynthesis?.cancel(); done?.(); };

  async function reply() {
    busy = true; ui.status('Thinking…');
    let m;
    for (let i = 0; i < 4; i++) {
      m = await chat(cfg.provider, cfg.key, model, msgs, tools ? { tools } : {});
      if (dead) return;
      if (!m.tool_calls?.length) break;
      msgs.push({ role: 'assistant', content: m.content || '', tool_calls: m.tool_calls });
      for (const c of m.tool_calls) {
        let args = {};
        try { args = JSON.parse(c.function.arguments || '{}'); } catch {}
        msgs.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(await ui.tool(c.function.name, args)) });
      }
    }
    const text = (m.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/[*#_`]/g, '').trim();
    if (text) { msgs.push({ role: 'assistant', content: text }); ui.add('them', text); ui.status('Speaking… tap the character to interrupt.'); await say(text); }
  }

  async function heard(text) {
    if (dead || !text) return;
    ui.add('you', text);
    msgs.push({ role: 'user', content: text });
    await reply();
  }
  const ready = () => { if (!dead) { busy = false; ui.status('Your turn. Speak now.'); listen(); } };
  const guard = p => p.then(ready).catch(e => { if (!dead) ui.fail(e); });

  // Grok: the browser's own speech recognition (Chrome, Edge).
  function listen() {
    if (cfg.provider !== 'grok' || rec || dead) return;
    rec = new Recognition();
    rec.lang = cfg.lang;
    let text = '', started = 0;
    rec.onspeechstart = () => { started = Date.now(); ui.level(.1, 0, false); };
    rec.onresult = e => { text = e.results[0][0].transcript.trim(); if (started) ui.level(0, (Date.now() - started) / 1000, true); };
    rec.onerror = e => { if (/not-allowed|audio-capture|service-not-allowed|language-not-supported/.test(e.error)) { dead = true; ui.fail(new ApiError('Speech recognition failed: ' + e.error)); } };
    rec.onend = () => { rec = null; if (dead) return; if (text) { busy = true; guard(heard(text)); } else if (!busy) setTimeout(listen, 250); };
    rec.start();
  }

  // Groq: cut the microphone audio on silence and send each piece to Whisper.
  let buf = [], voiced = 0, quiet = 0;
  function onChunk(data, rate) {
    const vol = rms(data), secs = data.length / rate;
    if (speaking && cfg.headphones && vol > .08) interrupt();
    if (busy) { buf = []; voiced = quiet = 0; ui.level(0, 0, false); return; }
    const loud = vol > .018;
    ui.level(vol, secs, loud);
    buf.push(data);
    if (loud) { voiced += secs; quiet = 0; } else quiet += secs;
    if (!voiced && buf.length > 5) buf.shift(); // keep half a second before speech
    if (voiced && (quiet > 1.1 || buf.length > 300)) {
      const chunks = buf, ok = voiced > .25;
      buf = []; voiced = quiet = 0;
      if (ok) { busy = true; guard(transcribe(chunks, rate).then(heard)); }
    }
  }
  async function transcribe(chunks, rate) {
    ui.status('Listening back…');
    const form = new FormData();
    form.append('file', wav(chunks, rate), 'turn.wav');
    form.append('model', 'whisper-large-v3-turbo');
    form.append('language', cfg.lang.slice(0, 2));
    const j = await groq('audio/transcriptions', cfg.key, { method: 'POST', body: form });
    return (j.text || '').trim();
  }

  async function start() {
    if (cfg.provider === 'grok' && !Recognition) return ui.fail(new ApiError('Grok calls need Chrome or Edge (speech recognition). Use a Groq or Gemini key on this browser.'));
    try {
      window.speechSynthesis?.getVoices();
      model = await pickChatModel(cfg.provider, cfg.key);
      if (cfg.provider === 'groq') {
        const stop = await openMic(16000, onChunk);
        if (dead) return stop();
        closeMic = stop;
      }
    } catch (e) { return ui.fail(e); }
    msgs.push({ role: 'user', content: 'The call has connected. Greet me and begin.' });
    guard(reply());
  }

  return { start, interrupt, stop() { dead = true; rec?.abort(); closeMic?.(); interrupt(); } };
}

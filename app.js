const $=id=>document.getElementById(id), API='https://generativelanguage.googleapis.com/';
const SCENES={hr:'You are an HR recruiter doing a short screening call for a fresher role. Ask one question at a time.',
complaint:'You are an annoyed customer whose delivery is three days late. The user is the support agent. Stay firm but polite.',
clinic:'You are a clinic receptionist. The user wants to book an appointment. Ask for the details you need.'};
const FILLERS=/\b(um+|uh+|erm+|hmm+|you know|i mean|basically|actually|like|matlab)\b/gi;
let ws,mic,inCtx,outCtx,playAt=0,sources=[],turns=[],speech=0,key;
try{key=sessionStorage.getItem('k');if(key)$('key').value=key}catch{}

function add(who,text){ // transcripts arrive in pieces
  let t=turns.at(-1);
  if(!t||t.who!==who){t={who,text:'',el:document.createElement('div')};t.el.className=who;$('log').append(t.el);turns.push(t)}
  t.text+=text;t.el.textContent=t.text;
}
const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
function play(data){
  const raw=atob(data),pcm=new Int16Array(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer);
  const a=outCtx.createBuffer(1,pcm.length,24000);a.getChannelData(0).set(Float32Array.from(pcm,v=>v/32768));
  const s=outCtx.createBufferSource();s.buffer=a;s.connect(outCtx.destination);
  playAt=Math.max(playAt,outCtx.currentTime);s.start(playAt);playAt+=a.duration;
  sources.push(s);s.onended=()=>sources=sources.filter(x=>x!==s);
}
const hush=()=>{sources.forEach(s=>s.stop());sources=[];playAt=0};

async function pickModel(){
  const r=await fetch(API+'v1beta/models?pageSize=1000&key='+key),j=await r.json();
  if(!r.ok)throw Error(j.error?.message||'Key check failed');
  const live=j.models.filter(m=>m.supportedGenerationMethods?.includes('bidiGenerateContent')&&!/transcribe|translate/.test(m.name)).map(m=>m.name);
  if(!live.length)throw Error('This key has no live voice model.');
  const chosen=$('model').value;
  $('model').length=1;live.forEach(n=>$('model').add(new Option(n.replace('models/',''),n)));$('model').value=chosen;
  return chosen||live.find(n=>n.endsWith('gemini-3.8-live'))||live[0];
}

async function startMic(){
  mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
  inCtx=new AudioContext({sampleRate:16000});
  const code=`registerProcessor('m',class extends AudioWorkletProcessor{b=[];process([[c]]){if(c){this.b.push(...c);if(this.b.length>=1600){this.port.postMessage(this.b.splice(0))}}return true}})`;
  await inCtx.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
  const node=new AudioWorkletNode(inCtx,'m');inCtx.createMediaStreamSource(mic).connect(node);
  node.port.onmessage=({data})=>{
    const vol=Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length);
    $('orb').style.setProperty('--v',Math.min(vol*3,.5));
    if(vol>.02&&!sources.length)speech+=data.length/16000;
    if(ws?.readyState===1)ws.send(JSON.stringify({realtimeInput:{audio:{data:b64(Int16Array.from(data,v=>Math.max(-1,Math.min(1,v))*32767).buffer),mimeType:'audio/pcm;rate=16000'}}}));
  };
}

$('start').onclick=async()=>{
  key=$('key').value.trim();if(!key)return $('key').focus();
  $('start').disabled=true;
  let job='';
  try{
    const link=$('job').value.trim();
    if(link){
      $('jobmsg').textContent='Reading the job link…';$('jobmsg').hidden=false;
      try{
        const r=await fetch('/.netlify/functions/read-job?url='+encodeURIComponent(link)),j=await r.json();
        if(!r.ok)throw Error(j.error||'Could not read that link.');
        job=j.text;$('jobmsg').textContent='Job link read: '+(j.title||link).slice(0,80);
      }catch(e){
        $('jobmsg').textContent='Job link failed: '+e.message+' (clear the link to start without it, or use local/agent.py --job-url)';$('start').disabled=false;return;
      }
    }else $('jobmsg').hidden=true;
    const model=await pickModel();try{sessionStorage.setItem('k',key)}catch{}
    outCtx=new AudioContext();turns=[];speech=0;$('log').textContent='';
    $('setup').hidden=$('report').hidden=true;$('call').hidden=false;$('status').textContent='Ringing…';
    ws=new WebSocket(API.replace('https','wss')+'ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key='+key);
    ws.onopen=()=>ws.send(JSON.stringify({setup:{model,generationConfig:{responseModalities:['AUDIO']},inputAudioTranscription:{},outputAudioTranscription:{},
      systemInstruction:{parts:[{text:SCENES[$('scene').value]+(job?' The user is practising for this job. Use the job details to ask relevant questions:\n'+job:'')+' This is a phone call. Speak English, in short natural sentences. Never break character.'}]}}}));
    ws.onmessage=async e=>{
      const m=JSON.parse(typeof e.data==='string'?e.data:await e.data.text());
      if(m.setupComplete){await startMic().catch(fail);$('status').textContent='Connected. You can interrupt at any time.';ws.send(JSON.stringify({realtimeInput:{text:'The call has connected. Greet me and begin.'}}))}
      const c=m.serverContent;if(!c)return;
      if(c.interrupted)hush();
      if(c.inputTranscription?.text)add('you',c.inputTranscription.text);
      if(c.outputTranscription?.text)add('them',c.outputTranscription.text);
      c.modelTurn?.parts?.forEach(p=>p.inlineData&&play(p.inlineData.data));
    };
    ws.onclose=e=>{if(mic||!turns.length)fail(Error('Call dropped. '+(e.reason||'Check your key and limits.')))};
  }catch(e){fail(e)}
};

function stop(){
  if(ws){ws.onclose=null;ws.close();ws=null}
  mic?.getTracks().forEach(t=>t.stop());mic=null;hush();inCtx?.close();outCtx?.close();inCtx=outCtx=null;
  $('call').hidden=true;$('setup').hidden=false;$('start').disabled=false;
}
function fail(e){stop();if(turns.length)review();show('p',e.message)}
function show(tag,text){const el=document.createElement(tag);el.textContent=text;$('report').append(el);$('report').hidden=false;return el}

$('end').onclick=()=>{stop();review()};
async function review(){
  $('report').textContent='';
  const mine=turns.filter(t=>t.who==='you').map(t=>t.text).join(' '),words=mine.split(/\s+/).filter(Boolean).length;
  if(!words)return show('p','No speech was picked up. Check your microphone and call again.');
  show('h2','Your call report');
  const stats=show('div','');stats.className='stats';
  [[words,'words spoken'],[speech>3?Math.round(words/speech*60):'–','words per minute (estimate)'],[(mine.match(FILLERS)||[]).length,'possible filler words']].forEach(([v,k])=>{
    const s=document.createElement('span'),b=document.createElement('b');b.textContent=v;s.append(b,k);stats.append(s)});
  const wait=show('p','Writing feedback…');
  try{
    const r=await fetch(API+'v1beta/models/gemini-flash-latest:generateContent?key='+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:
      `You coach spoken English. Review only the "you" lines. Reply in plain text, in ${$('lang').value}: a score out of 10, two strengths, and three of my sentences each with a better English version.\n\n`+turns.map(t=>t.who+': '+t.text).join('\n')}]}]})});
    const j=await r.json();if(!r.ok)throw Error(j.error?.message);
    wait.textContent=j.candidates[0].content.parts.map(p=>p.text||'').join('');wait.style.whiteSpace='pre-wrap';
  }catch(e){wait.textContent='Feedback failed: '+e.message;const b=show('button','Try again');b.onclick=review}
}

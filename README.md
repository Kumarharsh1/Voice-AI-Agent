<div align="center">

# 📞 CallCoach

**Practise spoken English on a mock phone call, then get a friendly report.**

![Voice](https://img.shields.io/badge/Voice-Gemini_Live-3ddc97) ![Feedback](https://img.shields.io/badge/Feedback-Gemini_Flash-ff8f6b) ![App](https://img.shields.io/badge/App-HTML_+_JavaScript-ffd166)

<img src="docs/agents.svg" alt="Cartoon of you, the Caller agent and the Coach agent" width="100%">

</div>

## 🤖 Which agent is working?

| When | Who | What it does |
|---|---|---|
| During the call | 🟢 **Caller agent** (Gemini Live) | Plays the recruiter, customer or receptionist and replies by voice |
| After you end the call | 🟠 **Coach agent** (Gemini Flash) | Reads the transcript, scores you and suggests better sentences |

Speaking speed and filler words are counted by plain JavaScript, not by an AI agent.

## 🔄 One call, step by step

```mermaid
sequenceDiagram
    actor You
    participant App as Browser app
    participant Caller as Caller agent
    participant Coach as Coach agent
    You->>App: Pick a scene and start
    App->>Caller: Scene instructions
    loop Live conversation
        You->>Caller: Your voice
        Caller-->>You: Spoken reply
    end
    You->>App: End call
    App->>Coach: Transcript
    Coach-->>You: Score and better sentences
```

## Features
- Three scenes: HR screening, customer complaint, doctor's appointment
- Live two-way voice with interruption handling (Gemini Live API)
- Live transcript
- Optional job link: paste a job page link and the caller asks about that job (on the Netlify site)
- Report with speaking speed, filler words and better sentences (English or Hindi)

## Run locally
    python -m http.server 8000
Open http://localhost:8000 and paste your own key from https://aistudio.google.com/apikey

## Deploy
- Netlify: import this repo. No build command; publish directory `.`
- The job link feature uses a Netlify Function (`netlify/functions/read-job.mjs`). It reads the page with plain fetch, needs no key and no browser.
- On a plain local server (`python -m http.server`) the function does not run. The call still works; leave the job link empty or use `netlify dev`.
- Render: New Static Site. Build command empty; publish directory `.` (the job link needs a small server, so it is off there).

## Limitations
- Each user brings their own API key. Never commit a key.
- Speaking speed is estimated from microphone volume.
- Filler counts depend on the transcript, which may drop "um"; words like "like" can be counted wrongly.
- Free-tier limits and model names change.

Built with help from an AI assistant.

## 🔒 Local mode: no API key

`local/agent.py` runs the call on your own computer. It does not run on Netlify.

| Job | Tool |
|---|---|
| Hearing you | faster-whisper |
| Thinking and coaching | Ollama |
| Speaking | Piper |
| Reading a job page | [Obscura](https://github.com/h4ckf0r0day/obscura) |

1. Install [Ollama](https://ollama.com), then run `ollama pull llama3.2`
2. Install Obscura (only needed for `--job-url`). Obscura is a separate repo: [h4ckf0r0day/obscura](https://github.com/h4ckf0r0day/obscura). Our script downloads its latest binary into `local/bin`:

```
python local/get_obscura.py
```

3. Run:

```
cd local
pip install -r requirements.txt
python -m piper.download_voices en_US-lessac-medium
python agent.py --scene hr
python agent.py --job-url https://example.com/job
```

Models are downloaded once. You take turns by pressing Enter, so you cannot interrupt the caller. Follow each website's terms when reading pages.

```mermaid
flowchart LR
    You[You speak] --> Whisper[faster-whisper hears you]
    Whisper --> Ollama[Ollama thinks and coaches]
    Ollama --> Piper[Piper speaks]
    Piper --> You
    Obscura[Obscura reads a job page] --> Ollama
```

| Folder | What is in it |
|---|---|
| `index.html`, `app.js` | Web app (Gemini Live + Gemini Flash), deployed on Netlify |
| `netlify/functions/read-job.mjs` | Netlify Function that reads a job page for the job link feature |
| `docs/` | Cartoon animation used in this README |
| `local/` | No-API-key mode: `agent.py`, `requirements.txt`, `get_obscura.py` |

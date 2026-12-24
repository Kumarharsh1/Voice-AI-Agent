<div align="center">

# 📞 CallCoach

**Practise spoken English on a mock phone call, then get a friendly report.**

[![Voice](https://img.shields.io/badge/Voice-Gemini_Live-3ddc97)](#-how-the-agents-work)
[![Feedback](https://img.shields.io/badge/Feedback-Gemini_Flash-ff8f6b)](#-how-the-agents-work)
[![App](https://img.shields.io/badge/App-HTML_+_JavaScript-ffd166)](#-run-locally)
[![Local](https://img.shields.io/badge/Local_mode-no_API_key-3ddc97)](#-local-mode-no-api-key)
[![Browser](https://img.shields.io/badge/Reads_a_job_link-Obscura-9cc4bc)](https://github.com/h4ckf0r0day/obscura)
[![Host](https://img.shields.io/badge/Hosted_on-Netlify-14606b)](#-deploy)

<img src="docs/agents.svg" alt="Cartoon: you speak with the Caller agent by voice, then the Coach agent reads the transcript and gives you a report" width="100%">

</div>

## 🤖 How the agents work

An **agent** here is the AI that plays the other person on the phone. CallCoach has two.

| When | Who | What it does |
|---|---|---|
| 🟢 During the call | **Caller agent** (Gemini Live) | Plays the recruiter, customer or receptionist. Listens to your voice and replies by voice, one question at a time. |
| 🟠 After you end the call | **Coach agent** (Gemini Flash) | Reads the transcript, scores you out of 10, and gives two strengths and three better sentences. |

**Inside one call**

1. You pick a scene. The app gives the Caller agent a short role: "You are an HR recruiter doing a short screening call…"
2. If you paste a job link, the page text goes into the role too. The Caller agent then asks about that job.
3. The Caller agent hears your voice, remembers what you said, and answers in short, natural English. It never breaks character and never gives feedback during the call.
4. You press **End call**. The Coach agent reads only your lines and writes the report in English or Hindi.
5. Words per minute and filler words ("um", "like") are counted by simple JavaScript, not by an AI.

```mermaid
sequenceDiagram
    actor You
    participant App as Browser app
    participant Caller as Caller agent
    participant Coach as Coach agent
    You->>App: Pick a scene and start
    App->>Caller: Role + job text (if any)
    loop Live conversation
        You->>Caller: Your voice
        Caller-->>You: Spoken reply
    end
    You->>App: End call
    App->>Coach: Transcript
    Coach-->>You: Score and better sentences
```

## ⚙️ Same call, two engines

CallCoach runs in two ways. The web app is one click away and uses a free Gemini key you paste in the page. The local mode runs fully on your computer and needs no key.

<img src="docs/modes.svg" alt="Two ways to run CallCoach: the web app on Netlify with Gemini Live and Gemini Flash, or local mode with faster-whisper, Ollama and Piper for free" width="100%">

| | Web app | Local mode |
|---|---|---|
| Runs on | Netlify, in your browser | Your computer |
| API key | Free Gemini key (kept in the tab) | None |
| Voice | Gemini Live (two-way, you can interrupt) | Ollama + Piper (press Enter to talk) |
| Coach report | Gemini Flash | Ollama |
| Job link | A Netlify Function reads the page | Obscura reads the page |
| Turn taking | Natural, full duplex | You press Enter to start and stop |

## 🎬 Three scenes

| Scene | Who the agent plays | You practise |
|---|---|---|
| 💼 `hr` | An HR recruiter on a screening call | Introducing yourself, skills, notice period |
| 📦 `complaint` | An annoyed customer whose delivery is late | Calm, clear customer support |
| 🩺 `clinic` | A clinic receptionist | Booking an appointment, giving details |

## ✨ Features

- Three scenes: HR screening, customer complaint, doctor's appointment
- Live two-way voice with interruption handling (Gemini Live API)
- Live transcript
- Optional job link: paste a job page link and the caller asks about that job (on the Netlify site)
- Report with speaking speed, filler words and better sentences (English or Hindi)
- Fully free local mode with no API key

## 🚀 Run locally

```
python -m http.server 8000
```

Open <http://localhost:8000> and paste your own key from <https://aistudio.google.com/apikey>.

The job link feature needs the Netlify Function, so on a plain local server leave it empty or run `netlify dev`.

## ☁️ Deploy

- Netlify: import this repo. No build command; publish directory `.` and functions directory `netlify/functions`.
- The job link feature uses a Netlify Function (`netlify/functions/read-job.mjs`). It reads the page with plain fetch, needs no key and no browser.
- Render: New Static Site. Build command empty; publish directory `.` (the job link needs a small server, so it is off there).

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

## 📁 Project map

| Path | What is in it |
|---|---|
| `index.html`, `app.js` | Web app (Gemini Live + Gemini Flash), deployed on Netlify |
| `netlify/functions/read-job.mjs` | Netlify Function that reads a job page for the job link feature |
| `docs/agents.svg` | Cartoon animation: you, the Caller agent and the Coach agent |
| `docs/modes.svg` | Graphic: web app vs local mode |
| `local/` | No-API-key mode: `agent.py`, `requirements.txt`, `get_obscura.py` |
| `netlify.toml` | Netlify publish and functions config |

## ⚠️ Limitations

- Each user brings their own API key. Never commit a key.
- Speaking speed is estimated from microphone volume.
- Filler counts depend on the transcript, which may drop "um"; words like "like" can be counted wrongly.
- Free-tier limits and model names change.
- The job link reader works on public pages only. It blocks local and private links, and pages that need a login return an error.
- Local mode has no live interruption: you and the caller take turns by pressing Enter.

Built with help from an AI assistant.

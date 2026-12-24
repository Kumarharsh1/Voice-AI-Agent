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

An **agent** here is the AI that plays the other person on the phone. CallCoach has two voice agents, plus two tools that do real work during a call (clinic booking and live price lookup).

| When | Who | What it does |
|---|---|---|
| 🟢 During the call | **Caller agent** (Gemini Live) | Plays the recruiter, customer or receptionist. Listens to your voice and replies by voice, one question at a time. |
| 🟠 After you end the call | **Coach agent** (Gemini Flash) | Reads the transcript, scores you out of 10, and gives two strengths and three better sentences. |
| 🟣 In clinic calls | **Clinic tools** (`check_slots`, `book_appointment`) | Find a real free slot at the demo clinic and save the booking with an ID. |
| 🔵 In shopping calls | **Price tool** (`find_lowest_price`) | Searches live web prices in India and returns the lowest offer it finds. |

**Inside one call**

1. You pick a scene. For HR, you can add a job link, company, role, experience level and a resume (paste or upload `.txt`, `.md` or `.pdf`). The Caller agent gets a short role that fits them.
2. In clinic calls, the receptionist uses two tools. `check_slots` reads the real free slots. `book_appointment` saves the appointment and returns a booking ID.
3. In shopping calls, the agent uses `find_lowest_price`. Live Google Search results give current prices on Amazon.in, Flipkart, Meesho and Myntra.
4. The Caller agent hears your voice, remembers what you said, and answers in short, natural English. It never breaks character and never gives feedback during the call.
5. You press **End call**. The Coach agent reads only your lines and writes the report in English or Hindi.
6. Words per minute and filler words ("um", "like") are counted by simple JavaScript, not by an AI.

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

## 🎬 Four scenes

| Scene | Who the agent plays | You practise |
|---|---|---|
| 💼 `hr` | An HR recruiter for your role, company and experience level | Introducing yourself, skills, notice period. Add a job link, resume, role and level (fresher to senior). |
| 📦 `complaint` | An annoyed customer whose delivery is late | Calm, clear customer support |
| 🩺 `clinic` | A receptionist at Sunrise Clinic (demo clinic) | Booking a real slot in the app, giving details, getting a booking ID |
| 🛒 `shopping` | A shopping helper with a live price tool | Asking for a product and hearing the lowest live price across Amazon.in, Flipkart, Meesho and Myntra |

## ✨ Features

- Four scenes: HR screening, customer complaint, clinic booking, shopping price check
- HR setup: job link, company, role, experience level (fresher to senior), resume paste or upload (`.txt`, `.md`, `.pdf`)
- Clinic booking saved for real in the app (Netlify Blobs): free-slot check, booking ID and cancel
- Shopping helper with real live prices from Google Search across Amazon.in, Flipkart, Meesho and Myntra (no order or payment)
- Live two-way voice with interruption handling (Gemini Live API)
- Live transcript
- Report with speaking speed, filler words and better sentences (English or Hindi)
- Fully free local mode with no API key (practice scenes only)

## 🚀 Run locally

```
python -m http.server 8000
```

Open <http://localhost:8000> and paste your own key from <https://aistudio.google.com/apikey>.

On a plain local server, the job link does not work (leave it empty or run `netlify dev`). Clinic bookings fall back to this browser's storage when the Netlify Function is not running. PDF resume reading loads pdf.js from a CDN, so it needs internet. Shopping price checks need internet and your Gemini key.

## ☁️ Deploy

- Netlify: import this repo. No build command; publish directory `.` and functions directory `netlify/functions`.
- The job link feature uses a Netlify Function (`netlify/functions/read-job.mjs`). It reads the page with plain fetch, needs no key and no browser.
- Clinic bookings use a Netlify Function (`netlify/functions/bookings.mjs`) and Netlify Blobs. `package.json` lists `@netlify/blobs`; Netlify installs it at deploy. No extra setup or key.
- Shopping price checks call Gemini 2.5 Flash-Lite with Google Search from your browser, with the key you paste. The free tier allows 500 grounded searches a day.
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

Models are downloaded once. You take turns by pressing Enter, so you cannot interrupt the caller. Local mode keeps the three practice scenes; clinic booking and shopping prices are web-app features. Follow each website's terms when reading pages.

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
| `lib/clinic.js` | Shared clinic rules: slots, phone and date checks, booking ID |
| `netlify/functions/read-job.mjs` | Netlify Function that reads a job page for the job link feature |
| `netlify/functions/bookings.mjs` | Netlify Function that lists free slots, saves bookings and cancels them in Netlify Blobs |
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
- The clinic is a demo clinic ("Sunrise Clinic, Dr. Meera Nair"). The booking is saved for real in this app, but it is not connected to a real hospital.
- Resume files stay in the browser tab and go only to Google with your call prompt. Only `.txt`, `.md` and text `.pdf` files are supported.
- Shopping prices come from live Google Search results, not from a direct deal with the shops. They can be wrong, old or missing (Meesho and Myntra often hide prices from search). Open the shop link before you buy. CallCoach cannot order or pay.
- Shopping search uses Gemini 2.5 Flash-Lite on the free tier (500 grounded searches a day, shared limit). If Google Search is not available for your key, the app says so and gives no price.
- If the Netlify Function is not running, clinic bookings stay only in that browser and are not shared with other devices.
- Local mode has no live interruption: you and the caller take turns by pressing Enter.

Built with help from an AI assistant.

<div align="center">

<img src="docs/hero.svg" alt="Cartoon: you and an AI caller chat on the phone in many languages" width="100%">

**Practise speaking on a phone call, then get a friendly report.**

### 🚀 [Try the live app → callcoach-kumarharsh.netlify.app](https://callcoach-kumarharsh.netlify.app/)

![Voice](https://img.shields.io/badge/Voice-Gemini_Live-7c6cff)
![Fallback](https://img.shields.io/badge/Fallback-Groq_%7C_Grok-ff9f43)
![Languages](https://img.shields.io/badge/Languages-17_options-3ddc97)
![Scenes](https://img.shields.io/badge/Scenes-12-ff7eb6)
![Host](https://img.shields.io/badge/Hosted_on-Netlify-14606b)

</div>

## 🎬 Meet the crew

<img src="docs/scenes.svg" alt="Cartoon characters for the twelve practice scenes" width="100%">

| Scene | You practise |
|---|---|
| 💼 Job interview | HR, technical, managerial or salary round, intern to manager |
| 📦 Complaint call | Calming an angry customer |
| 🩺 Clinic booking | Booking a real slot with one of four demo doctors |
| 🍽️ Restaurant · 🏨 Hotel | Reservations, orders, small problems |
| ✈️ Immigration · 🎓 Admission | Answering formal questions |
| 🏦 Bank · 💻 Tech support | Explaining and solving a problem |
| 📈 Sales · 💬 Free talk | Persuading and chatting |
| 🛒 Price finder | Asking for live prices in India (Gemini only) |

## 🤖 How it works

<img src="docs/flow.svg" alt="Flow: pick a scene, speak, AI answers, end call, get report" width="100%">

For an interview you can add the role, company, level, round, a job link and your resume (paste or upload `.txt`, `.md`, `.pdf`).

After **End call** you get a score out of 10, two strengths, three better sentences, a short grammar lesson, speaking speed and filler words. Your last scores are shown as a progress chart, saved only in your browser.

## 🗣️ Languages

English (Indian, British, American), Hindi, French, Italian, German, Japanese, Spanish, Portuguese, Korean, Chinese, Arabic, Bengali, Tamil, Telugu and Marathi. The report can be in a different language from the call. Quality differs between languages and accents.

## 🔑 Keys

<img src="docs/modes.svg" alt="Default path uses the site key through a Netlify Function; fallback uses your own key" width="100%">

| | Site owner's key | Your Gemini key | Your Groq key | Your Grok key |
|---|---|---|---|---|
| Voice | Gemini Live | Gemini Live | Whisper + browser voice | Browser speech + browser voice |
| Interrupt | By voice | By voice | Tap the character (by voice with headphones) | Tap the character |
| Browser | Modern browsers | Modern browsers | Modern browsers | Chrome or Edge |
| Price finder | Yes | Yes | No | No |

- Visitors need no key when the owner has set one up.
- When the quota runs out, the app shows a warning and opens the key box.
- A visitor's key stays in that browser tab. Gemini and Groq keys go straight to the provider. A Grok key also goes straight to xAI, but if the browser blocks that, it is passed through `relay.mjs` without being stored or logged.

## ☁️ Deploy on Netlify

1. Import this repo. No build command. Publish directory `.`
2. **Site configuration → Environment variables**, add:

| Name | Needed | What it does |
|---|---|---|
| `GEMINI_API_KEY` | For no-key visitors | Your key from [Google AI Studio](https://aistudio.google.com/apikey). Mark it as secret. |
| `MAX_DAILY_CALLS` | Optional | Daily cap on shared-key requests (default 200; a call with its report uses 2) |
| `GEMINI_LIVE_MODEL` | Optional | Force a particular live model |

3. Redeploy. The page shows **Free shared AI is ready**.

**Never put a key in the code or commit it.** The browser only receives a one-time token with the scene prompt locked in. The shared endpoint also has a per-visitor rate limit. It is still public, so keep your key on the free tier or set a budget in Google.

## 💻 Run on your computer

```
python -m http.server 8000
```

Open <http://localhost:8000> and paste your own key. (`netlify dev` also runs the functions.)

### Local mode: no API key

```
ollama pull llama3.2
python local/get_obscura.py          # only for --job-url
cd local
pip install -r requirements.txt
python -m piper.download_voices en_US-lessac-medium
python agent.py --scene hr
python -m piper.download_voices fr_FR-siwis-medium
python agent.py --scene hotel --lang fr
```

`--lang`: `en`, `en-gb`, `hi`, `fr`, `it`, `de`, `es`, `ja` (Japanese shows text only). Download the matching voice first: `en_GB-alan-medium`, `hi_IN-pratham-medium`, `it_IT-paola-medium`, `de_DE-thorsten-medium`, `es_ES-davefx-medium`. It uses Ollama, faster-whisper, Piper and [Obscura](https://github.com/h4ckf0r0day/obscura). You press Enter to take turns.

## 📁 Project map

| Path | What is in it |
|---|---|
| `index.html`, `style.css`, `app.js` | The web app |
| `js/engines.js`, `js/mascot.js` | Voice engines and the cartoon caller |
| `lib/scenes.js`, `lib/clinic.js` | Scenes, languages, prompts, clinic rules |
| `netlify/functions/` | `ai` (shared key), `relay` (Grok), `read-job`, `bookings` |
| `local/` | No-key mode |

## ⚠️ Limitations

- It is practice, not a real class or a certified assessment. The grammar tips are short and AI can be wrong.
- No accounts. Progress and your own key stay in your browser.
- With the shared key, the transcript, resume and job text pass through this site's function to Google. Do not include anything private.
- The job link works on public pages only.
- With Groq or Grok the voice comes from your device, so some languages may have no voice installed.
- Speaking speed and filler counts are estimates.
- The clinic and bank are made up. Never say a real card number, PIN or OTP.
- Free-tier limits and model names change.

Built with help from an AI assistant.

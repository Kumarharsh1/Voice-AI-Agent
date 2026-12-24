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
- Report with speaking speed, filler words and better sentences (English or Hindi)

## Run locally
    python -m http.server 8000
Open http://localhost:8000 and paste your own key from https://aistudio.google.com/apikey

## Deploy
- Netlify: import this repo. No build command; publish directory `.`
- Render: New Static Site. Build command empty; publish directory `.`

## Limitations
- Each user brings their own API key. Never commit a key.
- Speaking speed is estimated from microphone volume.
- Filler counts depend on the transcript, which may drop "um"; words like "like" can be counted wrongly.
- Free-tier limits and model names change.

Built with help from an AI assistant.

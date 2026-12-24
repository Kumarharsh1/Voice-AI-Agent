# CallCoach

Practise spoken English on a mock phone call. Pick a scene, talk to an AI caller in real time, then get a report.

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

## How it works
Browser mic (16 kHz PCM) -> Gemini Live over WebSocket -> 24 kHz audio playback.
The transcript goes to a Gemini text model for feedback.

## Limitations
- Each user brings their own API key. Never commit a key.
- Speaking speed is estimated from microphone volume.
- Filler counts depend on the transcript, which may drop "um"; words like "like" can be counted wrongly.
- Free-tier limits and model names change.

Built with help from an AI assistant.

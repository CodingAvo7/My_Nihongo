# My Nihongo · お祭り

A festival-pastel phone app for keeping Minna no Nihongo II (lessons 30–50) alive. Every lesson runs in the same order:

- **A · 会話劇場 Kaiwa Stage** — act the lesson's 会話 by voice. You pick your role; the other lines are read out, your lines are hidden behind a hint and checked against what you say. "Remix with Hachi" replays the scene in your life in Singapore with an AI partner.
- **B · 文型スロット Pattern Slots** — the 練習B drills as slot reels: the book's 例 is the pattern, a cue spins in, you say the transformed sentence and Hachi checks it and explains why (even when it's right).
- **Story (Truyện)** — one short story per lesson about Linh's family settling into Tokyo, written with that lesson's grammar; play it through with a moving highlight, tap kanji, answer 3 questions that Hachi checks.
- **C · 日本の一日 A Day in Japan** — the 練習C dialogues become a planner of errands; Hachi swaps the ① ② details into the dialogue and you play it. Includes a "sneaky review" slot from an older lesson.

Around that:

- **屋台ドロップ Drops** (inspired by Guridori) — small, mixed-format lessons (words, 例文, picture prompts, make-your-own sentences, 会話 lines, slots) arrive at the times you set, never the same kind twice in a row. Tap 😴 / 😵 on any drop to make things easier or harder. "Snap a page" turns a photo of a handout into drops.
- **まちがい瓶 Mistake jar** — every miss comes back after 1, 3, 7, 14 and 30 days.
- **Ask Hachi** — a shiba tutor who explains in English or Vietnamese.

## Files
- `index.html`, `app.js` — the app (progress lives in the browser's local storage; Settings has backup/restore)
- `lessons.js` — lessons 30–50, built from the Notion transcripts (grammar and vocab in English and Vietnamese)
- `words.js` — every kanji word in the app with its reading, Hán Việt and English meaning (tap any kanji word); Vietnamese meanings for words outside the vocab lists come from Hachi and are cached
- `img/i/` — festival icons
- `img/k/` — each lesson's 会話 illustration from the book; `img/p/` — picture drills; `img/banner.jpg` — the home banner
- `api/ai.js` — every AI feature (check, free sentence, errand rewrite, remix, Ask Hachi, snap)

The book illustrations are for personal study only; replace them before any public release.

## Vercel
Talk with Hachi → Live call uses the OpenAI Realtime API (`api/realtime.js` mints a short-lived key; the phone connects over WebRTC). It needs `OPENAI_API_KEY`; optional `OPENAI_REALTIME_MODEL` (default gpt-realtime-2.1, falls back to gpt-realtime-2.1-mini; set it to gpt-realtime-2.1-mini to cut costs about 3×), `OPENAI_REALTIME_VOICE` (default marin). Calls end automatically after 15 minutes. Written tips under your lines come from Claude.

Environment variables: `ANTHROPIC_API_KEY` (required for the AI features) and `APP_PASSCODE` (recommended; enter the same passcode in the app's Settings).

## Audio (ElevenLabs)
Same approach as Wasurenai: every fixed Japanese line can ship as an MP3 in `audio/`, named by an FNV-1a hash of the text. Until then the phone's Japanese voice is used.

1. Add the repo secret `ELEVENLABS_API_KEY` (Settings → Secrets and variables → Actions).
2. Actions → **Make audio (ElevenLabs)** → Run workflow with a Japanese voice ID (optional second voice for the other speaker; type `kaiwa` in "only" to voice just the dialogues first).
3. The workflow commits the clips and updates the clip list in `index.html`.

For text that has no recorded clip (Hachi's rewritten errands, Remix lines, model answers), `api/tts.js` voices it on the fly with the same voice — add `ELEVENLABS_API_KEY` to the Vercel project too.

`node tools/texts.mjs` lists every line and how many characters still need voicing.

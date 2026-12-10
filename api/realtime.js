import { checkPass } from "./_anthropic.js";

// Mints a short-lived OpenAI Realtime key so the phone can talk to Hachi over WebRTC
// (speech in, speech out, you can interrupt). Needs OPENAI_API_KEY on Vercel.
const MODELS = (process.env.OPENAI_REALTIME_MODEL ? [process.env.OPENAI_REALTIME_MODEL] : []).concat(["gpt-realtime-2.1", "gpt-realtime-2.1-mini"]);
const VOICE = process.env.OPENAI_REALTIME_VOICE || "marin";
const TRANSCRIBE = process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe";
const clip = (s, n) => String(s ?? "").slice(0, n);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!checkPass(req, res)) return;
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(501).json({ error: "OPENAI_API_KEY is not set on Vercel" });
  const b = req.body || {};
  const level = Number(b.diff ?? 1) === 0 ? "Speak slowly and simply (N4)." : Number(b.diff) === 2 ? "Speak naturally at N3 level." : "Speak clearly at N4 level with the odd N3 phrase.";
  const topics = {
    lesson: `today's Minna no Nihongo lesson ${clip(b.lesson, 4)} (${clip(b.title, 120)}). Create small situations where she naturally needs this grammar: ${clip(b.grammar, 500)}`,
    day: "her day today", family: "her family and weekend plans", work: "her work and life in Singapore"
  };
  const instructions = `You are Hachi, a cheerful shiba-inu Japanese conversation partner. You are talking out loud with Hoàng Anh, a Vietnamese woman living in Singapore with her husband and young daughter. Her Japanese is between N4 and N3. ${level}
Speak only Japanese, in polite form (です・ます). Keep each turn short: one or two sentences, then hand the turn back to her, usually with a question. Topic: ${topics[b.topic] || topics.lesson}.
If she makes a mistake, don't lecture: naturally repeat the correct version in your reply and carry on. If she seems stuck or switches to English or Vietnamese, rephrase more simply in Japanese. Start the conversation yourself with a friendly greeting and a simple question.`;
  let lastErr = "";
  for (const model of MODELS) {
    for (const withTranscribe of [true, false]) {
      const session = { type: "realtime", model, instructions, audio: { output: { voice: VOICE }, input: { turn_detection: { type: "semantic_vad" } } } };
      if (withTranscribe) session.audio.input.transcription = { model: TRANSCRIBE, language: "ja" };
      const r = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ session })
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.value) return res.json({ key: j.value, model, transcribe: withTranscribe });
      lastErr = (j.error && j.error.message) || "OpenAI " + r.status;
      if (r.status === 401 || r.status === 429) return res.status(r.status).json({ error: lastErr });
    }
  }
  res.status(502).json({ error: lastErr });
}

import { checkPass } from "./_anthropic.js";

// Voices text that has no pre-recorded clip (Hachi's rewritten errands, Remix lines, model answers…)
// with the same ElevenLabs voice as the recorded clips. Needs ELEVENLABS_API_KEY on Vercel.
const VOICE = process.env.ELEVENLABS_VOICE_ID || "rjHMioMSP8BHr6XxrcF8";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!checkPass(req, res)) return;
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return res.status(501).json({ error: "ELEVENLABS_API_KEY is not set on Vercel" });
  let text = String((req.body || {}).text || "").trim().slice(0, 400);
  if (!text) return res.status(400).json({ error: "No text" });
  if (!/[。！？!?.、」』…]$/.test(text)) text += "。";
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: 0.78 } })
  });
  if (!r.ok) return res.status(r.status).json({ error: "ElevenLabs " + r.status });
  res.setHeader("Content-Type", "audio/mpeg");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.send(Buffer.from(await r.arrayBuffer()));
}

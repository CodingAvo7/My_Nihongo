// Voices every fixed Japanese line with ElevenLabs (same approach as Wasurenai and Xiao Long Bao).
// Run by .github/workflows/audio.yml (needs the ELEVENLABS_API_KEY repo secret).
// Local run: ELEVENLABS_API_KEY=... VOICE_ID=... node tools/eleven.mjs
import fs from 'node:fs';

const KEY = process.env.ELEVENLABS_API_KEY;
const VOICE = process.env.VOICE_ID;
const VOICE_B = process.env.VOICE_ID_B || VOICE;   // second speaker in each 会話
const MODEL = process.env.MODEL_ID || 'eleven_multilingual_v2';
const SPEED = Number(process.env.SPEED || 0.9);
const LANG = process.env.LANGUAGE_CODE || '';
const ONLY = process.env.ONLY || '';               // "kaiwa" = only the dialogue lines
const REDO_SOME = process.env.REDO || '';          // "kaiwa" or "all": re-record clips that already exist
// Kanji words spelled in kana (tools/readings.py) so ElevenLabs can't misread them (水 → みず)
let READ = {}; try { READ = JSON.parse(fs.readFileSync('tools/readings.json', 'utf8')); } catch (e) {}
if (!KEY) throw new Error('Missing ELEVENLABS_API_KEY');
if (!VOICE) throw new Error('Missing VOICE_ID');

// Same FNV-1a hash the app uses to find a clip for a piece of text.
const fnv = t => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(t)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
let items = JSON.parse(fs.readFileSync('tools/audio-texts.json', 'utf8'));
const window = {}; new Function('window', fs.readFileSync('lessons.js', 'utf8'))(window);
const KAIWA = new Set(window.LESSONS.flatMap(p => p.kaiwa.map(l => l.t.replace(/[\s　]+/g, ''))));
if (ONLY === 'kaiwa') items = items.filter(([t]) => KAIWA.has(t));
fs.mkdirSync('audio', { recursive: true });
// Changing the voice, speed or model re-records every clip; otherwise only new lines are voiced.
const CFG = JSON.stringify({ VOICE, VOICE_B, SPEED, MODEL });
let prev = ''; try { prev = fs.readFileSync('tools/audio-voice.json', 'utf8').trim(); } catch (e) {}
const REDO = !!process.env.FORCE_ALL || (prev && prev !== CFG) || (!prev && VOICE !== 'xeizJaHsHrlfQdJJQmlK');
if (REDO) console.log('Voice settings changed: re-recording every clip');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function tts(text, voice) {
  // A lone word is easier to say clearly with a full stop after it.
  const read = READ[text] || text;
  const say = /[。！？!?.、」』…]$/.test(read) ? read : read + '。';
  for (let attempt = 1; attempt <= 5; attempt++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: say, model_id: MODEL, ...(LANG ? { language_code: LANG } : {}), voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: SPEED } })
    });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    const body = await r.text();
    if (r.status === 409 || r.status === 429 || r.status >= 500) { await sleep(3000 * attempt); continue; }
    throw new Error(`ElevenLabs ${r.status}: ${body.slice(0, 300)}`);
  }
  throw new Error('ElevenLabs kept failing for: ' + text);
}

let i = 0, made = 0;
async function worker(once) {
  while (i < items.length) {
    const [t, v] = items[i++], h = fnv(t);
    // Only voice new lines: existing clips are kept (set FORCE_ALL=1 to redo everything).
    const again = REDO || REDO_SOME === 'all' || (REDO_SOME === 'kaiwa' && KAIWA.has(t));
    if (again || !fs.existsSync(`audio/${h}.mp3`)) { fs.writeFileSync(`audio/${h}.mp3`, await tts(t, v === 'b' ? VOICE_B : VOICE)); made++; }
    if (i % 25 === 0) console.log(`${i}/${items.length}`);
    if (once) return;
  }
}
// First clip alone: a Voice Library voice is attached to the account on first use, and parallel first calls clash (HTTP 409).
await worker(true);
await Promise.all([worker(), worker()]);

fs.writeFileSync('tools/audio-voice.json', CFG + '\n');
// Point the app at every clip that exists (drop clips no longer used).
const all = JSON.parse(fs.readFileSync('tools/audio-texts.json', 'utf8')).map(([t]) => fnv(t));
const keep = new Set(all);
for (const f of fs.readdirSync('audio')) if (f.endsWith('.mp3') && !keep.has(f.slice(0, -4))) fs.unlinkSync('audio/' + f);
const have = all.filter(h => fs.existsSync(`audio/${h}.mp3`)).sort();
const html = fs.readFileSync('index.html', 'utf8');
const ver = 'el' + Date.now().toString(36);
const out = html.replace(/const AUDV='[^']*';/, `const AUDV='${ver}';`).replace(/const AUD=new Set\(\[[^\]]*\]\);/, 'const AUD=new Set(' + JSON.stringify(have) + ');');
if (!html.includes('const AUD=new Set(')) throw new Error('Could not find the AUD list in index.html');
fs.writeFileSync('index.html', out);
console.log(`Done: ${made} new clips, ${have.length} in the app, voice ${VOICE}${VOICE_B !== VOICE ? ' + ' + VOICE_B : ''}, model ${MODEL}, speed ${SPEED}`);

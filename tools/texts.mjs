// Builds tools/audio-texts.json: every fixed Japanese line the app can play, as [text, voice].
// voice "b" = the second speaker in a 会話 (uses VOICE_ID_B if set). Run: node tools/texts.mjs
import fs from 'node:fs';
const window = {};
new Function('window', fs.readFileSync('lessons.js', 'utf8'))(window);
new Function('window', fs.readFileSync('words.js', 'utf8'))(window);
// Must match sayText() in app.js.
const sayText = t => String(t || '').replace(/[～〜]/g, '').replace(/[\s　]+/g, '').trim();
const fnv = t => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(t)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const out = new Map();
const add = (t, v = 'a') => { t = sayText(t); if (!t || !/[\u3040-\u30ff\u3400-\u9fff]/.test(t) || out.has(t)) return; out.set(t, v); };
// Must match jpOnly() in app.js (grammar examples are played without their English notes).
const jpOnly = t => String(t).replace(/\([^)]*\)|（[^）]*）/g, '').replace(/[A-Za-z"'][^\u3040-\u30ff\u3400-\u9fff]*/g, '').trim();
for (const L of window.LESSONS) {
  const sp = [...new Set(L.kaiwa.map(l => l.s).filter(Boolean))];
  L.kaiwa.forEach(l => add(l.t, sp.indexOf(l.s) === 1 ? 'b' : 'a'));
  L.bunkei.forEach(b => add(b));
  L.reibun.forEach(r => r.forEach(x => add(x)));
  L.drills.forEach(d => { add(d.ans); d.items.forEach(x => add(x)); });
  (L.g2 || []).forEach(g => g.ex.forEach(e => add(jpOnly(e))));
  L.vocab.forEach(v => add(v.r || v.w));
  L.errands.forEach(e => e.lines.forEach(l => add(l.t, l.s === 'B' ? 'b' : 'a')));
  if (L.story) { add(L.story.title); L.story.lines.forEach(x => add(x)); L.story.q.forEach(q => { add(q.q); add(q.a.replace(/（例）/, '')); }); }
}
// Readings of every tappable word (the word card's play button says the reading)
for (const [s, d] of Object.entries(window.WORDS || {})) { add(d.r || s); if (d.lr) add(d.lr); }
const list = [...out];
fs.writeFileSync('tools/audio-texts.json', JSON.stringify(list));
const missing = list.filter(([t]) => !fs.existsSync('audio/' + fnv(t) + '.mp3'));
console.log(`${list.length} lines, ${missing.length} need voicing (${missing.map(x => x[0]).join('').length} characters)`);

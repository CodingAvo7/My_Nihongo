// Builds tools/audio-texts.json: every fixed Japanese line the app can play, as [text, voice].
// voice "b" = the second speaker in a 会話 (uses VOICE_ID_B if set). Run: node tools/texts.mjs
import fs from 'node:fs';
const window = {};
new Function('window', fs.readFileSync('lessons.js', 'utf8'))(window);
// Must match sayText() in app.js.
const sayText = t => String(t || '').replace(/[～〜]/g, '').replace(/[\s　]+/g, '').trim();
const fnv = t => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(t)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const out = new Map();
const add = (t, v = 'a') => { t = sayText(t); if (!t || /[A-Za-z]/.test(t) || out.has(t)) return; out.set(t, v); };
for (const L of window.LESSONS) {
  const sp = [...new Set(L.kaiwa.map(l => l.s).filter(Boolean))];
  L.kaiwa.forEach(l => add(l.t, sp.indexOf(l.s) === 1 ? 'b' : 'a'));
  L.bunkei.forEach(b => add(b));
  L.reibun.forEach(r => r.forEach(x => add(x)));
  L.drills.forEach(d => add(d.ans));
  L.vocab.forEach(v => add(v.r || v.w));
  L.errands.forEach(e => e.lines.forEach(l => add(l.t, l.s === 'B' ? 'b' : 'a')));
}
const list = [...out];
fs.writeFileSync('tools/audio-texts.json', JSON.stringify(list));
const missing = list.filter(([t]) => !fs.existsSync('audio/' + fnv(t) + '.mp3'));
console.log(`${list.length} lines, ${missing.length} need voicing (${missing.map(x => x[0]).join('').length} characters)`);

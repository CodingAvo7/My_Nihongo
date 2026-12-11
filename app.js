// My Nihongo · お祭り — Minna no Nihongo II (L30–50): A 会話劇場 → B 文型スロット → C 日本の一日,
// plus Guridori-style drops, the まちがい瓶 jar and Ask Hachi.
'use strict';
const LES = window.LESSONS || [];
const byN = n => LES.find(l => l.n === +n);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dkey = d => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const daysAgo = k => k ? Math.round((new Date(dkey()) - new Date(k)) / 864e5) : 999;
const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return dkey(d); };

// ---------- state
const LSK = 'mynihongo.v1';
const DEF = { settings: { lang: 'vi', diff: 1, slow: false, pass: '', times: ['08:30', '12:30', '21:00'], remind: false }, prog: {}, jar: [], streak: { last: '', count: 0 }, today: { date: '', n: 0 }, drops: { last: 0, queue: [], fmtLast: '' }, custom: [], cache: {} };
let S;
try { S = Object.assign(structuredClone(DEF), JSON.parse(localStorage.getItem(LSK) || '{}')); S.settings = Object.assign({}, DEF.settings, S.settings); } catch (e) { S = structuredClone(DEF); }
if (!S.settings.viSet) { S.settings.lang = 'vi'; S.settings.viSet = 1; }
const VI = () => S.settings.lang === 'vi';
const tr = (en, vi) => VI() ? vi : en;
const save = () => { try { localStorage.setItem(LSK, JSON.stringify(S)); } catch (e) {} };
const P = n => (S.prog[n] = S.prog[n] || { A: '', B: '', C: '', cdone: [] });

function bumpStreak() {
  const t = dkey();
  if (S.streak.last === t) return;
  S.streak.count = S.streak.last === addDays(-1) ? S.streak.count + 1 : 1;
  S.streak.last = t; save();
}
function markStep(n, step) { P(n)[step] = dkey(); bumpStreak(); save(); }
const lessonDone = n => { const p = S.prog[n]; return p && p.A && p.B && p.C ? [p.A, p.B, p.C].sort()[0] : ''; };

function todaysLesson() {
  if (S.today.date === dkey() && byN(S.today.n)) return byN(S.today.n);
  const order = LES.slice().sort((a, b) => (lessonDone(a.n) || '0000').localeCompare(lessonDone(b.n) || '0000') || a.n - b.n);
  S.today = { date: dkey(), n: order[0].n }; save();
  return order[0];
}

// ---------- helpers
function toast(t, ms = 2600) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), ms); }
async function api(mode, body) {
  const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json', 'x-passcode': S.settings.pass || '' }, body: JSON.stringify(Object.assign({ mode, lang: S.settings.lang, diff: S.settings.diff }, body)) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 401 ? 'Passcode needed — add it in Settings.' : (j.error || 'Hachi is away (' + r.status + ')'));
  return j;
}
const norm = s => String(s || '').replace(/[\s　。、，,.！？!?「」『』（）()…・～〜ー\-]/g, '').replace(/[ァ-ン]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
function sim(a, b) {
  a = norm(a); b = norm(b); if (!a || !b) return 0;
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[m][n] / Math.max(m, n);
}

// ---------- tappable kanji words (readings, Hán Việt, meanings)
const WORDS = window.WORDS || {}, HV = window.HV || {};
const VOC = {}; LES.forEach(l => l.vocab.forEach(v => { if (!VOC[v.w]) VOC[v.w] = v; }));
const WRE = new RegExp(Object.keys(WORDS).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).concat('[\u4e00-\u9fff々]+').join('|'), 'g');
function jp(t) {
  t = String(t ?? ''); let out = '', last = 0;
  t.replace(WRE, (m, off) => { out += esc(t.slice(last, off)) + `<span class="w" data-w="${esc(m)}">${esc(m)}</span>`; last = off + m.length; return m; });
  return out + esc(t.slice(last));
}
const hvOf = s => [...String(s)].filter(c => /[\u4e00-\u9fff]/.test(c)).map(c => HV[c] || '?').join(' ');
document.addEventListener('click', e => { const w = e.target.closest && e.target.closest('.w'); if (w) { e.stopPropagation(); e.preventDefault(); openWord(w.dataset.w); } }, true);
async function openWord(s) {
  const d = WORDS[s] || { r: '', l: s, lr: '', hv: hvOf(s), en: '' };
  const v = VOC[d.l] || VOC[s] || null;
  const reading = d.lr || d.r || (v && v.r) || '';
  const hv = (d.hv || hvOf(d.l)).toUpperCase();
  const ck = 'w:' + d.l;
  const box = document.createElement('div'); box.className = 'sheet'; box.onclick = ev => { if (ev.target === box) box.remove(); };
  const draw = (ai, busy) => {
    const mean = v ? (VI() ? v.vi : v.e) : ai ? (VI() ? ai.vi : ai.en) : '';
    box.innerHTML = `<div class="in">
      <div class="between"><div><div style="font-size:34px;font-weight:900;line-height:1.2">${esc(s)}</div><div style="font-size:16px;color:var(--rosed);font-weight:700">${esc(d.r || reading)}</div></div>
        <div class="row">${sayBtn(d.r || reading || s)}<button class="icon" aria-label="Close" onclick="this.closest('.sheet').remove()">✕</button></div></div>
      ${d.l !== s ? `<div style="font-size:13px;color:var(--mut);margin-top:6px">${tr('Dictionary form', 'Thể từ điển')}: <b style="color:var(--ink)">${esc(d.l)}</b> ${esc(d.lr || '')}</div>` : ''}
      <div class="lbl">HÁN VIỆT</div><div style="font-size:20px;font-weight:900;letter-spacing:.04em">${esc(hv)}</div>
      <div class="lbl">${tr('MEANING', 'NGHĨA')}</div>
      <div style="font-size:16px;line-height:1.5">${mean ? esc(mean) : busy ? '<span class="spinner"></span>' : esc(VI() ? '' : d.en)}</div>
      ${ai && ai.note ? `<div class="gnote">${esc(ai.note)}</div>` : ''}
      ${VI() && d.en ? `<div class="en" style="margin-top:6px">EN: ${esc(d.en)}</div>` : ''}
      <div class="row" style="margin-top:14px"><button class="btn soft sm" onclick="jarAdd({type:'word',n:0,q:${esc(JSON.stringify(s))},a:${esc(JSON.stringify((d.r || reading) + ' · ' + (mean || d.en)))}});toast('${tr('Added to the jar', 'Đã bỏ vào bình')}')">+ ${tr('Jar', 'Bình')}</button></div>
    </div>`;
  };
  document.body.appendChild(box);
  const cached = S.cache[ck];
  draw(cached, !v && !cached && VI());
  if (!v && !cached && VI()) {
    try { const j = await api('word', { word: s, lemma: d.l, reading, hv }); S.cache[ck] = j; save(); if (box.isConnected) draw(j); }
    catch (e) { if (box.isConnected) draw({ vi: d.en ? d.en : '（' + e.message + '）' }); }
  }
}

// ---------- sentence translation (tap 訳 on any sentence, or turn on Dịch for all)
const TRS = new Set();
const trKey = t => 'tr:' + S.settings.lang + ':' + t;
function jt(t) {
  t = String(t ?? ''); if (!t.trim()) return '';
  const c = S.cache[trKey(t)], on = S.settings.autoTr || TRS.has(t);
  return `${jp(t)}<button class="tb" data-s="${esc(t)}" aria-label="${tr('Translate', 'Dịch')}">訳</button><span class="trx${on ? ' on' : ''}" data-s="${esc(t)}">${c ? esc(c) : on ? '…' : ''}</span>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.tb'); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const t = b.dataset.s; if (TRS.has(t)) TRS.delete(t); else TRS.add(t);
  document.querySelectorAll('.trx').forEach(x => { if (x.dataset.s === t) x.classList.toggle('on', TRS.has(t) || !!S.settings.autoTr); });
  fillTr();
}, true);
let trBusy = false;
async function fillTr() {
  if (trBusy) return;
  const need = [...new Set([...document.querySelectorAll('.trx.on')].map(x => x.dataset.s).filter(t => !S.cache[trKey(t)]))].slice(0, 25);
  document.querySelectorAll('.trx.on').forEach(x => { const c = S.cache[trKey(x.dataset.s)]; if (c) x.textContent = c; });
  if (!need.length) return;
  trBusy = true;
  try { const j = await api('tr', { items: need }); (j.t || []).forEach((x, i) => { if (x && need[i]) S.cache[trKey(need[i])] = x; }); save(); }
  catch (e) { document.querySelectorAll('.trx.on').forEach(x => { if (!S.cache[trKey(x.dataset.s)]) x.textContent = '（' + e.message + '）'; }); trBusy = false; return; }
  trBusy = false;
  document.querySelectorAll('.trx.on').forEach(x => { const c = S.cache[trKey(x.dataset.s)]; if (c) x.textContent = c; });
  if (document.querySelector('.trx.on') && [...document.querySelectorAll('.trx.on')].some(x => !S.cache[trKey(x.dataset.s)])) fillTr();
}
function toggleAutoTr() { S.settings.autoTr = !S.settings.autoTr; save(); render(); }

// ---------- audio (ElevenLabs clip if present, else device voice)
let jaVoice = null, aEl = null;
function pickVoice() { try { const vs = speechSynthesis.getVoices(); jaVoice = vs.find(v => /ja[-_]JP/i.test(v.lang) && /Kyoko|O-ren|Google|Siri/i.test(v.name)) || vs.find(v => /^ja/i.test(v.lang)) || null; } catch (e) {} }
try { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; } catch (e) {}
const fnv = s => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const sayText = t => String(t || '').replace(/[～〜]/g, '').replace(/[\s　]+/g, '').trim();
function stopAudio() { sayTok++; try { speechSynthesis.cancel(); } catch (e) {} if (aEl) { aEl.onended = null; aEl.onerror = null; aEl.pause(); } }
function deviceSay(t, onend) {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ja-JP'; if (jaVoice) u.voice = jaVoice; u.rate = S.settings.slow ? .72 : .92; if (onend) { u.onend = onend; u.onerror = onend; } speechSynthesis.speak(u); }
  catch (e) { onend && onend(); }
}
const CLOUD = new Map();   // text -> object URL of a voiced clip from /api/tts
let ttsOff = false;       // set when the server has no ElevenLabs key
function playUrl(url, t, onend) {
  if (!aEl) aEl = new Audio();
  aEl.src = url; aEl.playbackRate = S.settings.slow ? .8 : 1;
  aEl.onended = () => onend && onend(); aEl.onerror = () => deviceSay(t, onend);
  aEl.play().catch(() => deviceSay(t, onend));
}
let sayTok = 0;
function say(t, onend) {
  t = sayText(t); if (!t) { onend && onend(); return; }
  stopAudio(); const h = fnv(t), tok = ++sayTok;
  if (AUD.has(h)) return playUrl('audio/' + h + '.mp3?v=' + AUDV, t, onend);
  if (CLOUD.has(t)) return playUrl(CLOUD.get(t), t, onend);
  if (ttsOff || !/[\u3040-\u30ff\u3400-\u9fff]/.test(t)) return deviceSay(t, onend);
  fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json', 'x-passcode': S.settings.pass || '' }, body: JSON.stringify({ text: t }) })
    .then(r => { if (r.status === 501) ttsOff = true; if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then(b => { const u = URL.createObjectURL(b); CLOUD.set(t, u); if (tok === sayTok) playUrl(u, t, onend); })
    .catch(() => { if (tok === sayTok) deviceSay(t, onend); });
}
// iPhone: unlock the audio element on the first tap so clips can play after a short wait.
document.addEventListener('touchstart', function unlock() {
  if (!aEl) aEl = new Audio();
  aEl.src = 'data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQxAADB8AhSmxhIIEVCSiJrDCQBTcu3UrAIwUdkRgQbFAZC1CQEwTJ9mjRvBA4UOLD8nKVOWfh+UlK3z/177OXrfOdKl7pyn3Xf//WreyTRUoAWgBgkOAGbZHBgG1OF6zM82DWbZaUmMBptgQhGjsyYqc9ae9XFz280948NMBWInljyzsNRFLPWdnZGWrddDsjK1unuSrVN9jJsK8KuQtQCtMBjCEtImISdNKJOopIpBFpNSMbIHCSRpRR5iakjTiyzLhchUUBwCgyKiweBv/7UsQbg8isVNoMPMjAAAA0gAAABEVFGmgqK////9bP/6XCykxBTUUzLjEwMKqqqqqqqqqqqqqq';
  aEl.play().catch(() => {});
  document.removeEventListener('touchstart', unlock);
}, { once: true, passive: true });
window.sayIt = el => say(el.dataset.say);

// ---------- speech input
let rec = null;
function listen(onText) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) { toast('Speech input isn’t available in this browser — type instead.'); return false; }
  stopAudio(); if (rec) { try { rec.stop(); } catch (e) {} }
  rec = new R(); rec.lang = 'ja-JP'; rec.interimResults = true; rec.continuous = false;
  rec.onresult = e => { let t = ''; for (const x of e.results) t += x[0].transcript; onText(t, e.results[e.results.length - 1].isFinal); };
  rec.onend = rec.onerror = () => { rec = null; document.querySelectorAll('.mic.rec').forEach(m => m.classList.remove('rec')); };
  try { rec.start(); } catch (e) { return false; }
  return true;
}

// ---------- stickers (simple original drawings)
const ic = (n, s = 32, st = '') => `<img src="img/i/${n}.png" width="${s}" height="${s}" alt="" style="object-fit:contain;flex:none;${st}">`;
const ST0 = {
  lantern: (s = 30) => `<svg width="${s}" height="${s * 1.3}" viewBox="0 0 30 40" aria-hidden="true"><rect x="10" y="1" width="10" height="4" rx="1" fill="#3B2E3A"/><ellipse cx="15" cy="20" rx="12" ry="14" fill="#E06B8F"/><path d="M4 14h22M3 20h24M4 26h22" stroke="#F7B3C6" stroke-width="1.4"/><text x="15" y="23" font-size="8" text-anchor="middle" fill="#fff" font-weight="700">祭</text><rect x="10" y="33" width="10" height="4" rx="1" fill="#3B2E3A"/></svg>`,
  goldfish: (s = 44) => `<svg width="${s}" height="${s * .7}" viewBox="0 0 40 28" aria-hidden="true"><path d="M26 14c6-8 12-10 13-6-2 3-2 9 0 12-1 4-7 2-13-6z" fill="#F7A28B"/><ellipse cx="16" cy="14" rx="13" ry="9" fill="#F0705A"/><circle cx="9" cy="12" r="1.8" fill="#3B2E3A"/></svg>`,
  kakigori: (s = 38) => `<svg width="${s}" height="${s}" viewBox="0 0 34 34" aria-hidden="true"><path d="M5 15c0-9 24-9 24 0z" fill="#F7B3C6"/><path d="M5 15h24l-4 15H9z" fill="#DCEFFB" stroke="#8BB8D6"/><text x="17" y="26" font-size="8" text-anchor="middle" fill="#E06B8F" font-weight="900">氷</text></svg>`,
  furin: (s = 26) => `<svg width="${s}" height="${s * 1.6}" viewBox="0 0 30 48" aria-hidden="true"><path d="M5 18c0-8 4-14 10-14s10 6 10 14z" fill="#DCEFFB" stroke="#8BB8D6"/><path d="M15 18v8" stroke="#3B2E3A"/><rect x="10" y="26" width="10" height="18" rx="1" fill="#FCE1E8" stroke="#E06B8F"/></svg>`,
  torii: (s = 28) => `<svg width="${s}" height="${s}" viewBox="0 0 36 36" aria-hidden="true"><path d="M2 6q16-4 32 0v4H2z" fill="#E0505A"/><rect x="5" y="13" width="26" height="3" fill="#E0505A"/><rect x="8" y="9" width="3.5" height="26" fill="#E0505A"/><rect x="24.5" y="9" width="3.5" height="26" fill="#E0505A"/></svg>`,
  uchiwa: (s = 28) => `<svg width="${s}" height="${s * 1.3}" viewBox="0 0 34 44" aria-hidden="true"><circle cx="17" cy="15" r="14" fill="#3D4F8C"/><text x="17" y="19" font-size="10" text-anchor="middle" fill="#fff" font-weight="900">祭</text><rect x="15" y="28" width="4" height="15" rx="2" fill="#C9A26B"/></svg>`,
  hachi: (s = 40) => `<svg width="${s}" height="${s}" viewBox="0 0 40 40" aria-hidden="true"><path d="M7 14L9 3l9 7zM33 14L31 3l-9 7z" fill="#E59A4C"/><circle cx="20" cy="22" r="15" fill="#F0A85A"/><ellipse cx="20" cy="27" rx="10" ry="8" fill="#FFF3E2"/><circle cx="14" cy="20" r="2" fill="#3B2E3A"/><circle cx="26" cy="20" r="2" fill="#3B2E3A"/><ellipse cx="20" cy="25" rx="2.6" ry="1.8" fill="#3B2E3A"/><path d="M17 28q3 3 6 0" stroke="#3B2E3A" fill="none" stroke-width="1.3"/><path d="M5 12q15-6 30 0" stroke="#fff" stroke-width="3" fill="none"/><circle cx="12" cy="10.5" r="1.6" fill="#E06B8F"/></svg>`
};
const ST = {
  lantern: (s = 30) => ic('sakura', s * 1.2), goldfish: (s = 44) => ic('goldfish', s), kakigori: (s = 38) => ic('kakigori', s),
  furin: (s = 26) => ic('furin', s * 1.3), torii: (s = 28) => ic('happi', s * 1.1), uchiwa: (s = 28) => ic('uchiwa', s),
  hachi: (s = 40) => `<img src="img/icon192.png" width="${s}" height="${s}" alt="Hachi" style="border-radius:50%;flex:none">`
};
const SCAL = c => `<svg class="scallop" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10 Q5 0 10 10 Q15 0 20 10 Q25 0 30 10 Q35 0 40 10 Q45 0 50 10 Q55 0 60 10 Q65 0 70 10 Q75 0 80 10 Q85 0 90 10 Q95 0 100 10Z" fill="${c}"/></svg>`;
const ICO = {
  back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3B2E3A" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  mic: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"><path d="M5 12l5 5 9-10"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="12" rx="7" ry="8"/><path d="M5 9h14M5 15h14M9 3h6M9 21h6"/></svg>',
  jar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3h8M7 6h10v2a3 3 0 0 0 2 3v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8a3 3 0 0 0 2-3z"/></svg>',
  ask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>'
};
const backBtn = (fn = "go('home')") => `<button class="icon" aria-label="Back" onclick="${fn}">${ICO.back}</button>`;
const micBtn = fn => `<button class="mic" aria-label="Hold to speak" onclick="${fn}">${ICO.mic}</button>`;
const avatar = name => `<div class="av">${esc((name || '？').slice(0, 1))}</div>`;
const sayBtn = t => `<button class="chip" style="padding:6px 10px" aria-label="Play" data-say="${esc(t)}" onclick="sayIt(this)">${ICO.play}</button>`;

// ---------- router
let V = { name: 'home' };
function go(name, extra) { stopAudio(); if (name === 'ask' || name === 'settings' || name === 'home') closeAsk(); V = Object.assign({ name }, extra || {}); render(); window.scrollTo(0, 0); }
function render() {
  const f = VIEWS[V.name] || VIEWS.home;
  $('#app').innerHTML = f();
  const tab = { home: 'home', lesson: 'home', remix: 'home', drops: 'drops', jar: 'jar', ask: 'ask', settings: 'settings' }[V.name];
  $('#nav').innerHTML = [['home', 'ホーム', ic('lantern', 30)], ['drops', '屋台', ic('stall', 30)], ['jar', '瓶', ic('goldfish', 30)], ['ask', 'ハチ', ST.hachi(30)], ['settings', '設定', ic('uchiwa', 30)]]
    .map(([k, l, i]) => `<button class="${tab === k ? 'on' : ''}" onclick="go('${k}')" aria-label="${l}">${i}<span>${l}</span></button>`).join('');
  const pill = ['lesson', 'drops', 'jar', 'remix'].includes(V.name);
  let tp = $('#trpill'); if (!tp) { tp = document.createElement('button'); tp.id = 'trpill'; tp.onclick = toggleAutoTr; document.body.appendChild(tp); }
  tp.className = 'trpill' + (pill ? '' : ' hide') + (S.settings.autoTr ? ' on' : '');
  tp.textContent = tr('Translate: ', 'Dịch: ') + (S.settings.autoTr ? tr('on', 'bật') : tr('off', 'tắt'));
  let ab = $('#askbtn'); if (!ab) { ab = document.createElement('button'); ab.id = 'askbtn'; ab.className = 'askbtn'; ab.onclick = openAsk; document.body.appendChild(ab); }
  ab.className = 'askbtn' + (['lesson', 'drops', 'jar', 'remix'].includes(V.name) && !AK.open ? '' : ' hide');
  ab.innerHTML = ST.hachi(26) + '<span>' + tr('Ask Hachi', 'Hỏi Hachi') + '</span>';
  if (V.name !== 'ask' && TK.listening) stopTalk();
  if (V.name !== 'ask' && LIVE) liveStop();
  if (AK.open) drawAsk();
  fillTr();
  if (V.after) { const a = V.after; V.after = null; a(); }
}
const VIEWS = {};

// ================= HOME
VIEWS.home = () => {
  const L = todaysLesson(), p = P(L.n), done = ['A', 'B', 'C'].filter(k => p[k] === dkey()).length;
  const due = S.jar.filter(j => j.due <= dkey()).length;
  makeDrops();
  const dq = S.drops.queue.length;
  const step = (k, name, sub) => {
    const d = p[k] === dkey();
    return `<button class="task" onclick="openLesson(${L.n},'${k}')"><span style="position:relative;flex:none;display:flex">${ic({ A: 'mask', B: 'shooting', C: 'happi' }[k], 34, d ? 'opacity:.55' : '')}${d ? `<span class="dot done" style="position:absolute;right:-4px;bottom:-4px;width:18px;height:18px">${ICO.check.replace('width="14" height="14"', 'width="10" height="10"')}</span>` : ''}</span><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:900;${d ? 'text-decoration:line-through;color:var(--mut)' : ''}">${name}</div><div style="font-size:12px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(sub)}</div></div></button>`;
  };
  const cells = LES.map(l => {
    const ld = lessonDone(l.n), a = daysAgo(ld);
    const st = l.n === L.n ? 'background:var(--rose);color:#fff' : !ld ? 'background:#fff;color:var(--mut);box-shadow:inset 0 0 0 1.5px var(--line)' : a <= 7 ? 'background:var(--mintt);color:var(--mintd)' : 'background:var(--but);color:var(--butd)';
    return `<button class="lcell" style="${st}" onclick="openLesson(${l.n},'O')" aria-label="Lesson ${l.n}">${l.n}</button>`;
  }).join('');
  const hr = new Date().getHours();
  const hi = hr < 11 ? 'おはよう' : hr < 18 ? 'こんにちは' : 'こんばんは';
  return `
  <div class="banner"><img src="img/banner.jpg" alt="Festival night with lanterns, a torii and Mt Fuji; a girl with a 日本語 fan, a shiba inu and a boy with a candy apple"></div>
  <div class="pad between" style="margin-top:6px"><div style="font-size:21px;font-weight:900">${hi}、Hoàng Anh さん</div><div style="font-size:12px;color:var(--mut);font-weight:700">${new Date().getMonth() + 1}月${new Date().getDate()}日</div></div>
  <div style="margin:14px 20px 0;border-radius:22px;background:var(--lavt);overflow:hidden;box-shadow:0 4px 14px rgba(110,91,176,.15)">
    ${SCAL('#CFC3EE')}
    <div style="padding:10px 12px 14px" class="row">
      <div class="ring">
        <div style="font-size:12px;font-weight:900;color:var(--lavd)">第${L.n}課</div>
        <svg width="78" height="78" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="32" fill="none" stroke="#fff" stroke-width="9"/><circle cx="40" cy="40" r="32" fill="none" stroke="#6E5BB0" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(done / 3) * 201} 201" stroke-opacity="${done ? 1 : 0}" transform="rotate(-90 40 40)"/><text x="40" y="46" font-size="17" font-weight="900" text-anchor="middle" fill="#3B2E3A">${done}/3</text></svg>
        <div style="font-size:12px;font-weight:700;color:var(--lavd)">${done === 3 ? 'おつかれ！' : done ? 'いい調子！' : 'がんばろう'}</div>
      </div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px">
        ${step('A', 'A · 会話劇場', L.kaiwaTitle)}
        ${step('B', 'B · 文型スロット', L.title)}
        ${step('C', 'C · 日本の一日', (L.errands.length * 2) + tr(' errands', ' việc cần làm'))}
      </div>
    </div>
  </div>
  <div class="pad" style="display:flex;gap:12px;margin-top:12px">
    <button class="mini" style="background:var(--but)" onclick="go('drops')"><div style="font-size:12px;font-weight:900;color:var(--butd)">屋台ドロップ</div><div class="big">${dq}</div><div style="font-size:12px;font-weight:700;color:var(--butd)">${dq ? tr('new drops', 'món mới') : tr('next at ', 'lần tới ') + nextDropTime()}</div><div class="stk">${ic('takoyaki', 50)}</div></button>
    <button class="mini" style="background:var(--mint)" onclick="go('jar')"><div style="font-size:12px;font-weight:900;color:var(--mintd)">まちがい瓶</div><div class="big">${due}</div><div style="font-size:12px;font-weight:700;color:var(--mintd)">${due ? tr('to review today', 'cần ôn hôm nay') : S.jar.length + tr(' in the jar', ' trong bình')}</div><div class="stk">${ic('goldfish', 50)}</div></button>
  </div>
  <div class="card" style="margin:12px 20px 0;padding:12px 14px">
    <div class="between" style="margin-bottom:8px"><div style="font-size:14px;font-weight:900">みんなの日本語 II · 30→50</div><div style="font-size:12px;font-weight:700;color:var(--rosed)">連続 ${S.streak.last === dkey() || S.streak.last === addDays(-1) ? S.streak.count : 0}日 🔥</div></div>
    <div class="grid7">${cells}</div>
    <div class="row" style="gap:12px;margin-top:8px;font-size:11px;color:var(--mut)"><span><b style="color:var(--mintd)">●</b> ${tr('fresh', 'còn nhớ')}</span><span><b style="color:var(--butd)">●</b> ${tr('fading', 'sắp quên')}</span><span><b style="color:var(--rose)">●</b> ${tr('today', 'hôm nay')}</span><span>${tr('tap any lesson', 'chạm bài bất kỳ')}</span></div>
  </div>
  <div style="height:10px"></div>`;
};
function nextDropTime() {
  const now = new Date(), hm = now.getHours() * 60 + now.getMinutes();
  const ts = S.settings.times.map(t => { const [a, b] = t.split(':').map(Number); return a * 60 + b; }).sort((a, b) => a - b);
  const n = ts.find(t => t > hm) ?? ts[0];
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
}

// ================= LESSON (overview + A/B/C)
let RUN = null;     // dialogue run for A and C
let BS = null;      // B session
function openLesson(n, step) {
  const L = byN(n);
  if (step === 'A') { startRun(L, L.kaiwa, defaultRole(L), 'A'); }
  if (step === 'B') { startB(L); }
  go('lesson', { n, step });
  if (step === 'A') playAll(0);
}
function defaultRole(L) {
  const sp = [...new Set(L.kaiwa.map(l => l.s).filter(Boolean))];
  const pref = ['ミラー', 'ワット', 'シュミット', 'クララ', 'タワポン', 'カリナ', 'イー', 'グプタ', 'ワン', 'ハンス', 'サントス', 'マリア'];
  return pref.find(p => sp.includes(p)) || sp[1] || sp[0];
}
function stepsBar(n, step) {
  const p = P(n);
  return `<div class="steps">${['A', 'B', 'C', 'S'].map(k => `<span class="${k === step ? 'on' : p[k] === dkey() ? 'done' : ''}" onclick="openLesson(${n},'${k}')">${k === 'S' ? tr('Story', 'Truyện') : k}${p[k] === dkey() ? ' ✓' : ''}</span>`).join('')}</div>`;
}
VIEWS.lesson = () => {
  const L = byN(V.n);
  const titles = { O: `第${L.n}課`, A: `第${L.n}課 · 会話劇場`, B: `第${L.n}課 · 文型スロット`, C: `第${L.n}課 · 日本の一日`, S: `第${L.n}課 · ${tr('Story', 'Truyện')}` };
  let body = '';
  if (V.step === 'O') body = overview(L);
  if (V.step === 'A') body = viewRun(L);
  if (V.step === 'B') body = viewB(L);
  if (V.step === 'C') body = V.errand != null ? viewRun(L) : viewC(L);
  if (V.step === 'S') body = viewStory(L);
  const right = V.step === 'A' && RUN ? `${Math.min(RUN.i + 1, RUN.lines.length)} / ${RUN.lines.length}` : V.step === 'B' && BS ? `${Math.min(BS.i + 1, BS.items.length)} / ${BS.items.length}` : `L${L.n}`;
  return `<div class="top">${backBtn(V.step === 'C' && V.errand != null ? `go('lesson',{n:${L.n},step:'C'})` : "go('home')")}<h2>${titles[V.step]}</h2><div class="badge">${right}</div></div>
  ${V.step !== 'O' ? stepsBar(L.n, V.step) : ''}${body}`;
};
const jpOnly = t => String(t).replace(/\([^)]*\)|（[^）]*）/g, '').replace(/[A-Za-z"'][^\u3040-\u30ff\u3400-\u9fff]*/g, '').trim();
function gramCards(L) {
  return (L.g2 || []).map(g => { const p = VI() ? g.pv || g.p : g.p, m = VI() ? g.mv ?? g.m : g.m, n = VI() ? g.nv ?? g.note : g.note; return `<div class="gp">
    <div class="gpat">${esc(p)}</div>
    ${m ? `<div class="gmean">${esc(m)}</div>` : ''}
    ${g.ex.length ? `<div class="gexs">${g.ex.map(e => `<div class="gex"><span>${jt(e)}</span>${jpOnly(e) ? sayBtn(jpOnly(e)) : ''}</div>`).join('')}</div>` : ''}
    ${n ? `<div class="gnote">${jp(n.replace(/^\((.*)\)\.?$/, "$1"))}</div>` : ''}
  </div>`; }).join('');
}
function overview(L) {
  return `<div class="pad">
    <div class="card" style="overflow:hidden"><img class="picimg" src="${L.img}" alt="Lesson ${L.n} conversation illustration" style="max-height:220px;object-fit:contain"><div style="padding:10px 14px;background:var(--pink);font-weight:900">${esc(L.kaiwaTitle)}</div></div>
    <div class="row" style="gap:8px;margin-top:12px"><button class="btn" style="flex:1" onclick="openLesson(${L.n},'A')">A 会話</button><button class="btn soft" style="flex:1" onclick="openLesson(${L.n},'B')">B 文型</button><button class="btn mintb" style="flex:1" onclick="openLesson(${L.n},'C')">C 一日</button></div>
    <button class="btn ghost" style="width:100%;margin-top:10px" onclick="openLesson(${L.n},'S')">📖 ${tr('Story', 'Truyện')}: ${esc(L.story ? L.story.title : '')}</button>
    <div class="lbl">${tr('GRAMMAR', 'NGỮ PHÁP')}</div>
    ${gramCards(L)}
    <div class="lbl">文型</div>
    <div class="card" style="padding:4px 14px">${L.bunkei.map(b => `<div class="between" style="padding:8px 0"><div style="font-size:16px;line-height:1.6">${jt(b)}</div>${sayBtn(b)}</div>`).join('')}</div>
    <div class="lbl">${tr('WORDS · tap for details', 'TỪ VỰNG · chạm để xem')}</div>
    <div style="display:flex;flex-direction:column;gap:6px">${L.vocab.map(v => `<button class="vrow" onclick="openWord(${esc(JSON.stringify(v.w))})"><span style="font-size:17px;font-weight:900">${esc(v.w)}</span>${v.r ? `<span style="color:var(--rosed);font-size:13px">${esc(v.r)}</span>` : ''}<span style="flex:1;text-align:right;font-size:13px;color:var(--mut)">${esc(VI() ? v.vi : v.e)}</span></button>`).join('')}</div>
    <div class="row" style="margin-top:14px"><button class="btn ghost sm" onclick="S.today={date:dkey(),n:${L.n}};save();go('home')">${tr("Make this today's lesson", 'Chọn làm bài hôm nay')}</button><button class="btn ghost sm" onclick="askAbout(${L.n})">${tr('Ask Hachi', 'Hỏi Hachi')}</button></div>
  </div>`;
}

// ---------- dialogue runner (A and C)
function startRun(L, lines, role, kind, extra) {
  RUN = Object.assign({ n: L.n, lines: lines.map(l => ({ s: l.s, t: l.t })), role, kind, i: 0, heard: '', shown: false, score: null, results: [], mode: kind === 'A' ? 'listen' : 'play', pi: -1, playing: false }, extra || {});
}
function hintFor(t) {
  const d = S.settings.diff;
  if (d === 0) return esc(t.slice(0, Math.ceil(t.length / 2))) + '…';
  if (d === 2) return '…';
  return esc(t.slice(0, 3)) + '…';
}
function viewRun(L) {
  const R = RUN; if (!R) return '';
  const speakers = [...new Set(R.lines.map(l => l.s).filter(Boolean))];
  const head = R.kind === 'A'
    ? `<div class="pad"><div class="card" style="overflow:hidden;position:relative"><div style="background:var(--pink)">${SCAL('#FFFFFF')}</div><img class="picimg" src="${L.img}" alt="Lesson ${L.n} conversation scene" style="max-height:190px;object-fit:contain;border-radius:0"><div style="padding:9px 14px;background:var(--pink)" class="between"><div style="font-weight:900;font-size:15px">${esc(L.kaiwaTitle)}</div><div style="font-size:12px;font-weight:700;color:var(--rosed)">${tr('You are', 'Bạn là')} ${esc(R.role)}</div></div><div style="position:absolute;top:14px;right:10px">${ST.furin(24)}</div></div>
      <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px"><button class="chip mint" onclick="RUN.mode='listen';RUN.pi=-1;render()">🎧 ${tr('Listen', 'Nghe')}</button><span style="font-size:12px;color:var(--mut);font-weight:700">${tr('Play as', 'Vai')}</span>${speakers.map(s => `<button class="chip ${s === R.role ? 'on' : ''}" onclick="RUN.role='${esc(s)}';RUN.i=0;RUN.shown=false;RUN.heard='';RUN.results=[];render();autoPlay()">${esc(s)}</button>`).join('')}</div></div>`
    : `<div class="pad"><div class="card" style="padding:12px 14px;background:var(--mintt)"><div class="row">${ST.torii(26)}<div style="font-weight:900">${esc(R.title || 'Errand')}</div></div><div style="font-size:13px;margin-top:6px;color:var(--mintd)">Today's details: <b>${esc(R.sub)}</b>${R.offline ? '<br><span style="color:var(--rosed)">Hachi couldn’t rewrite it, so this is the book version — swap the details in yourself as you speak.</span>' : ''}</div></div></div>`;
  if (R.mode === 'listen') {
    const lines = R.lines.map((l, k) => `<div class="msg ${l.s === R.role ? 'me' : ''}" id="ln${k}">${l.s === R.role ? '' : avatar(l.s)}<div class="bubble lb${k === R.pi ? ' cur' : ''}" onclick="playOne(${k})">${l.s ? `<div style="font-size:11px;font-weight:800;color:var(--rosed)">${esc(l.s)}</div>` : ''}${jt(l.t)}</div></div>`).join('');
    return `${head}<div class="pad" style="margin-top:12px">${lines}
      <div class="row" style="justify-content:center;gap:10px;margin-top:14px;flex-wrap:wrap"><span id="lctl">${listenBtn()}</span>
        <button class="btn" onclick="RUN.playing=false;stopAudio();RUN.mode='play';RUN.i=0;RUN.results=[];render();autoPlay()">${tr('Role-play', 'Nhập vai')} →</button>
      </div>
      <div style="font-size:12px;color:var(--mut);text-align:center;margin-top:8px">${tr('Tap any line to hear it again.', 'Chạm vào câu bất kỳ để nghe lại.')}</div></div>`;
  }
  let chat = '';
  for (let k = 0; k < Math.min(R.i, R.lines.length); k++) {
    const l = R.lines[k], mine = l.s === R.role;
    chat += `<div class="msg ${mine ? 'me' : ''}">${mine ? '' : avatar(l.s)}<div class="bubble" onclick="say(${JSON.stringify(l.t).replace(/"/g, '&quot;')})">${jt(l.t)}</div></div>`;
  }
  let cur = '';
  if (R.i < R.lines.length) {
    const l = R.lines[R.i], mine = l.s === R.role;
    if (!mine) {
      cur = `<div class="msg">${avatar(l.s)}<div class="bubble">${jt(l.t)}</div></div>
      <div class="row" style="justify-content:center;gap:10px;margin-top:6px"><button class="btn ghost sm" onclick="say(RUN.lines[RUN.i].t)">${ICO.play} ${tr('Again', 'Nghe lại')}</button><button class="btn sm" onclick="runNext()">${tr('Next', 'Tiếp')} →</button></div>`;
    } else {
      const grams = (byN(R.n).g2 || []).map(g => g.p).filter(x => x && x.length < 26).slice(0, 3);
      cur = `<div class="msg me"><div class="bubble blank">${R.shown ? jt(l.t) : (R.heard ? esc(R.heard) : `<span class="hand" style="color:var(--rosed)">${hintFor(l.t)}</span>`)}</div></div>
      ${R.score != null ? `<div class="fb ${R.score >= .6 ? 'good' : 'bad'}">${R.score >= .8 ? tr('すごい！ Spot on.', 'すごい！ Chuẩn luôn.') : R.score >= .6 ? tr('Close enough — nice.', 'Gần đúng rồi — tốt lắm.') : tr('Not quite — compare with the line.', 'Chưa đúng lắm — so với câu gốc nhé.')} <b>${Math.round(R.score * 100)}%</b>${R.shown ? '' : ''}<div style="margin-top:4px">${jp(l.t)}</div></div>` : ''}
      <div style="font-size:12px;color:var(--mut);text-align:right;margin-top:4px">${tr('Your line — say it out loud', 'Lượt của bạn — nói to lên')}${grams.length ? ' · ' + grams.map(esc).join(' · ') : ''}</div>
      <div class="row" style="justify-content:center;gap:14px;margin-top:14px">
        <button class="btn ghost sm" onclick="RUN.shown=true;say(RUN.lines[RUN.i].t);render()">${tr('Show', 'Xem')}</button>
        ${micBtn('runListen(this)')}
        ${R.score != null || R.shown ? `<div class="row" style="flex-direction:column;gap:6px"><button class="btn mintb sm" onclick="runGrade(true)">Got it</button><button class="btn soft sm" onclick="runGrade(false)">Jar it</button></div>` : `<button class="btn ghost sm" onclick="runType()">${tr('Type', 'Gõ')}</button>`}
      </div>`;
    }
  } else {
    const ok = R.results.filter(Boolean).length;
    cur = `<div class="card" style="padding:16px;text-align:center;margin-top:8px"><div style="font-size:30px">🎆</div><div style="font-weight:900;margin:6px 0">${R.kind === 'A' ? '会話 complete' : 'Errand done'}</div><div style="font-size:13px;color:var(--mut)">${ok}/${R.results.length} lines without help</div>
      <div class="row" style="justify-content:center;gap:8px;margin-top:12px;flex-wrap:wrap">
      ${R.kind === 'A' ? `<button class="btn ghost sm" onclick="RUN.i=0;RUN.results=[];render()">Again</button><button class="btn soft sm" onclick="startRemix(${R.n})">Remix with Hachi</button><button class="btn sm" onclick="openLesson(${R.n},'B')">Next: B →</button>`
        : `<button class="btn sm" onclick="go('lesson',{n:${R.n},step:'C'})">Back to the planner</button>`}</div></div>`;
  }
  return `${head}<div class="pad" style="margin-top:12px">${chat}${cur}</div>`;
}
// Listen mode updates only the highlight and the button — no re-render, so nothing flashes or jumps.
function listenBtn() {
  const R = RUN; if (!R) return '';
  return R.playing ? `<button class="btn ghost" onclick="RUN.playing=false;stopAudio();listenUI()">⏸ ${tr('Pause', 'Dừng')}</button>`
    : `<button class="btn ghost" onclick="playAll(RUN.pi >= 0 && RUN.pi < RUN.lines.length - 1 ? RUN.pi : 0)">▶ ${tr('Listen to it all', 'Nghe cả bài')}</button>`;
}
function listenUI(scroll) {
  const R = RUN; if (!R) return;
  document.querySelectorAll('.bubble.lb').forEach((b, k) => b.classList.toggle('cur', k === R.pi));
  const c = $('#lctl'); if (c) c.innerHTML = listenBtn();
  if (scroll && R.pi >= 0) {
    const el = document.getElementById('ln' + R.pi);
    if (el) { const r = el.getBoundingClientRect(), bottom = window.innerHeight - 100; if (r.top < 70 || r.bottom > bottom) window.scrollBy({ top: r.top - window.innerHeight * 0.35, behavior: 'smooth' }); }
  }
}
function playOne(k) { const R = RUN; R.playing = false; R.pi = k; listenUI(); say(R.lines[k].t); }
function playAll(i) {
  const R = RUN; if (!R) return;
  R.playing = true; const n = R.n;
  const step = k => {
    if (RUN !== R || !R.playing || V.name !== 'lesson' || V.step !== 'A' || V.n !== n) return;
    if (k >= R.lines.length) { R.playing = false; R.pi = -1; listenUI(); return; }
    R.pi = k; listenUI(true);
    say(R.lines[k].t, () => setTimeout(() => step(k + 1), 350));
  };
  if (!$('#lctl')) render();
  step(i);
}
function runNext() {
  const R = RUN; R.i++; R.heard = ''; R.shown = false; R.score = null;
  if (R.i >= R.lines.length) finishRun(); render(); autoPlay();
}
function autoPlay() { const R = RUN; if (R && R.mode !== 'listen' && R.i < R.lines.length && R.lines[R.i].s !== R.role) say(R.lines[R.i].t); }
function runListen(btn) {
  btn.classList.add('rec');
  listen((t, fin) => { RUN.heard = t; if (fin) { RUN.score = sim(t, RUN.lines[RUN.i].t); RUN.shown = true; } render(); });
}
function runType() {
  const t = prompt('Type your line in Japanese'); if (!t) return;
  RUN.heard = t; RUN.score = sim(t, RUN.lines[RUN.i].t); RUN.shown = true; render();
}
function runGrade(ok) {
  const R = RUN, l = R.lines[R.i];
  R.results.push(ok && R.score != null && R.score >= .6);
  if (!ok) jarAdd({ type: 'line', n: R.n, q: `${R.i ? R.lines[R.i - 1].s + '：' + R.lines[R.i - 1].t + '\n' : ''}${l.s}：…`, a: l.t });
  runNext();
}
function finishRun() {
  const R = RUN;
  if (R.kind === 'A') { markStep(R.n, 'A'); toast('A done — 会話劇場 ✓'); }
  else { const p = P(R.n); if (!p.cdone.includes(R.key)) p.cdone.push(R.key); if (p.cdone.length >= Math.min(2, errandsOf(byN(R.n)).length)) markStep(R.n, 'C'); save(); }
}

// ---------- B: pattern slots
function startB(L) {
  const pool = [];
  L.drills.forEach((d, di) => d.items.forEach((cue, k) => pool.push({ di, cue, k })));
  const size = [6, 10, 99][S.settings.diff];
  const byD = L.drills.map((_, di) => shuffle(pool.filter(p => p.di === di)));
  const items = []; let r = 0;
  while (items.length < Math.min(size, pool.length)) { for (const q of byD) if (q[r] && items.length < size) items.push(q[r]); r++; }
  BS = { n: L.n, items, i: 0, ans: '', fb: null, busy: false, err: '', right: 0 };
}
function viewB(L) {
  const B = BS; if (!B) return '';
  if (B.i >= B.items.length) return `<div class="pad"><div class="card" style="padding:18px;text-align:center"><div style="font-size:30px">🎯</div><div style="font-weight:900;margin:6px 0">Slots cleared</div><div style="font-size:13px;color:var(--mut)">${B.right}/${B.items.length} right first time · misses went into the jar</div><div class="row" style="justify-content:center;gap:8px;margin-top:12px"><button class="btn ghost sm" onclick="startB(byN(${L.n}));render()">Spin again</button><button class="btn sm" onclick="openLesson(${L.n},'C')">Next: C →</button></div></div></div>`;
  const it = B.items[B.i], d = L.drills[it.di];
  const others = d.items.filter(x => x !== it.cue);
  const pics = L.pics.length && B.i === 0 ? `<div class="card" style="overflow:hidden;margin-bottom:12px">${L.pics.map(p => `<img class="picimg" src="${p}" alt="Picture drill from the book" style="border-radius:0">`).join('')}</div>` : '';
  return `<div class="pad">${pics}
    <div style="border-radius:22px;background:var(--but);overflow:hidden;box-shadow:0 4px 14px rgba(154,116,16,.15)">${SCAL('#F7DE7E')}
      <div style="padding:6px 12px 12px">
        <div style="font-size:12px;font-weight:900;color:var(--butd)">PATTERN · 例</div>
        <div style="font-size:15px;line-height:1.7;margin-top:4px">${d.cue ? jp(d.cue) + ' <b style="color:var(--rosed)">→</b> ' : ''}<span class="hand" style="font-size:16px">${jt(d.ans)}</span> ${sayBtn(d.ans)}</div>
        <div class="reel spin" style="margin-top:10px" id="reel"><div class="ghost">${esc(others[0] || '')}</div><div class="win">${jt(it.cue)}</div><div class="ghost">${esc(others[1] || '')}</div></div>
      </div></div>
    <textarea class="inp" id="bans" rows="2" placeholder="${tr('Say it (mic) or type it…', 'Nói (mic) hoặc gõ câu trả lời…')}" style="margin-top:12px" oninput="BS.ans=this.value">${esc(B.ans)}</textarea>
    ${B.err ? `<div class="fb bad">${esc(B.err)}<div style="margin-top:6px">Compare with the pattern above, then rate yourself:</div><div class="row" style="margin-top:8px"><button class="btn mintb sm" onclick="bNext(true)">I had it</button><button class="btn soft sm" onclick="bNext(false)">Jar it</button></div></div>` : ''}
    ${B.fb ? `<div class="fb ${B.fb.ok ? 'good' : 'bad'}"><b>${B.fb.ok ? 'そのとおり！' : 'Almost —'}</b> <span style="font-size:16px">${jp(B.fb.model)}</span> ${sayBtn(B.fb.model)}<div class="kana">${esc(B.fb.kana || '')}</div><div class="en">${esc(B.fb.english || '')}</div><ul>${(B.fb.why || []).map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
    <div class="between" style="margin-top:14px">
      <div class="row" style="gap:2px">${ST.goldfish(38)}</div>
      ${micBtn('bListen(this)')}
      ${B.fb || B.err ? (B.fb ? `<button class="btn sm" onclick="bNext(${!!(B.fb && B.fb.ok)})">Spin ↻</button>` : '<span style="width:80px"></span>') : `<button class="btn soft sm" ${B.busy ? 'disabled' : ''} onclick="bCheck()">${B.busy ? '<span class="spinner"></span>' : 'Check'}</button>`}
    </div></div>`;
}
function bListen(btn) { btn.classList.add('rec'); listen((t, fin) => { BS.ans = t; const el = $('#bans'); if (el) el.value = t; if (fin) bCheck(); }); }
async function bCheck() {
  const B = BS, L = byN(B.n), it = B.items[B.i], d = L.drills[it.di];
  if (!B.ans.trim()) { toast('Say or type your answer first'); return; }
  B.busy = true; render();
  try { B.fb = await api('check', { lesson: L.n, grammar: L.grammar.join(' / '), exCue: d.cue, exAns: d.ans, cue: it.cue, answer: B.ans }); B.err = ''; }
  catch (e) { B.err = e.message; }
  B.busy = false; render();
}
function bNext(ok) {
  const B = BS, L = byN(B.n), it = B.items[B.i], d = L.drills[it.di];
  if (ok && !B.err) B.right++;
  if (!ok) jarAdd({ type: 'drill', n: L.n, q: it.cue, a: B.fb ? B.fb.model : '(pattern) ' + d.ans, ex: d.cue + ' → ' + d.ans });
  B.i++; B.ans = ''; B.fb = null; B.err = '';
  if (B.i >= B.items.length) { markStep(L.n, 'B'); toast('B done — 文型スロット ✓'); }
  render();
}

// ---------- C: a day in Japan (練習C errands)
const errandsOf = L => L.errands.flatMap((e, ei) => (e.subs.length ? e.subs : ['（book version）']).map((s, si) => ({ ei, si, sub: s, key: ei + '.' + si })));
function viewC(L) {
  const p = P(L.n), list = errandsOf(L), past = LES.filter(x => x.n !== L.n && lessonDone(x.n));
  const sneak = (past.length ? pick(past) : pick(LES.filter(x => x.n !== L.n)));
  const days = ['日', '月', '火', '水', '木', '金', '土'];
  return `<div class="ring-binder">${'<i></i>'.repeat(9)}</div>
  <div class="card" style="margin:0 16px;padding:16px 16px 8px">
    <div class="between"><div class="row" style="gap:6px">${ST.torii(26)}<div style="font-size:18px;font-weight:900">きょうの用事</div></div><div class="hand" style="font-size:13px;color:var(--rosed);background:var(--pink);padding:3px 10px;border-radius:8px">${days[new Date().getDay()]}曜日 · 東京</div></div>
    ${list.map(e => { const d = p.cdone.includes(e.key); const first = L.errands[e.ei].lines[0]; return `<button class="errand" onclick="openErrand(${L.n},${e.ei},${e.si})">
      <div style="flex:none;width:22px;padding-top:2px">${d ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2F7D60" stroke-width="3" stroke-linecap="round"><path d="M4 13l5 5 11-12"/></svg>' : '<div style="width:18px;height:18px;border-radius:5px;border:2px solid var(--lav)"></div>'}</div>
      <div style="flex:1;min-width:0"><div class="hand" style="font-size:15px;${d ? 'text-decoration:line-through;color:var(--mut)' : ''}">${jp(S.cache['t' + L.n + '.' + e.key] || e.sub)}</div><div style="font-size:11px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(first ? first.t : '')}</div></div>
      <span class="chip pink" style="font-size:11px;padding:3px 8px">L${L.n}</span></button>`; }).join('')}
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn sm" onclick="openLesson(${L.n},'S')">${tr('Next: Story', 'Tiếp: Truyện')} →</button></div>
    <div style="font-size:12px;color:var(--mut);padding:10px 0 4px">${tr("Do any two to tick off C. You play A; Hachi swaps today's details into the book dialogue.", 'Làm hai việc bất kỳ là xong C. Bạn đóng vai A; Hachi thay chi tiết hôm nay vào hội thoại trong sách.')}</div>
  </div>
  <div class="pad" style="display:flex;gap:12px;margin-top:12px">
    <div style="flex:1;border-radius:20px;background:var(--lavt);padding:10px 12px"><div style="font-size:12px;font-weight:900;color:var(--lavd)">きょうの気分</div><div style="display:flex;gap:8px;margin-top:6px;font-size:22px">${['😊', '😐', '😵‍💫'].map((m, i) => `<button style="border:none;background:none;font-size:22px;opacity:${(p.mood ?? -1) === i ? 1 : .35}" onclick="P(${L.n}).mood=${i};save();render()">${m}</button>`).join('')}</div></div>
    <button style="flex:1.3;border-radius:20px;background:var(--but);padding:10px 12px;border:none;text-align:left" onclick="sneaky(${sneak.n})"><div style="font-size:12px;font-weight:900;color:var(--butd)">Sneaky review</div><div style="font-size:13px;margin-top:4px;line-height:1.4">A quick slot from L${sneak.n}: ${esc(sneak.title.split('・')[0])}</div></button>
  </div>`;
}
async function openErrand(n, ei, si) {
  const L = byN(n), e = L.errands[ei], sub = e.subs[si] || '', key = ei + '.' + si, ck = 'c' + n + '.' + key;
  RUN = null; go('lesson', { n, step: 'C', errand: key });
  if (!e.subs.length) { startRun(L, e.lines, 'A', 'C', { key, sub: 'book version', title: 'Book dialogue' }); render(); autoPlay(); return; }
  if (S.cache[ck]) { const c = S.cache[ck]; startRun(L, c.lines, 'A', 'C', { key, sub, title: c.title }); render(); autoPlay(); return; }
  $('#app').insertAdjacentHTML('beforeend', `<div class="pad" style="text-align:center;margin-top:30px"><span class="spinner"></span><div style="font-size:13px;color:var(--mut);margin-top:8px">Hachi is setting up the errand…</div></div>`);
  try {
    const c = await api('adapt', { lines: e.lines, sub });
    if (!c.lines || !c.lines.length) throw new Error('empty');
    S.cache[ck] = c; S.cache['t' + n + '.' + key] = c.title; save();
    startRun(L, c.lines, 'A', 'C', { key, sub, title: c.title });
  } catch (err) { startRun(L, e.lines, 'A', 'C', { key, sub, title: 'Book dialogue', offline: true }); }
  if (V.name === 'lesson' && V.errand === key) { render(); autoPlay(); }
}
function sneaky(n) {
  const L = byN(n), d = pick(L.drills.filter(x => x.items.length)), cue = pick(d.items);
  showDrop({ type: 'drill', n, cue, ex: d, id: 'sneak' + Date.now() }, true);
}

// ================= STORY (one per lesson: play-through with a moving highlight, tappable kanji, questions)
let SP = null;
const STORY_ICON = ['lantern', 'sakura', 'happi', 'uchiwa', 'mask', 'furin', 'goldfish', 'apple', 'takoyaki', 'kakigori', 'dango', 'taiyaki', 'cotton', 'shooting', 'poi', 'stall'];
function trLine(t) { const c = S.cache[trKey(t)], on = S.settings.autoTr; return `<span class="trx${on ? ' on' : ''}" data-s="${esc(t)}">${c ? esc(c) : on ? '…' : ''}</span>`; }
function viewStory(L) {
  const st = L.story; if (!st) return '';
  if (!SP || SP.n !== L.n) SP = { n: L.n, pi: -1, playing: false, ans: {}, fb: {}, busy: {}, show: {} };
  const lines = st.lines.map((t, k) => `<span class="sl${k === SP.pi ? ' cur' : ''}" onclick="storyOne(${k})">${jp(t)}${trLine(t)}</span>`).join('');
  const qs = st.q.map((q, i) => { const fb = SP.fb[i]; return `<div class="card" style="padding:12px 14px;margin-top:10px">
      <div style="font-size:16px;line-height:1.6"><b style="color:var(--rosed)">Q${i + 1}</b> ${jt(q.q)} ${sayBtn(q.q)}</div>
      <textarea class="inp" id="sq${i}" rows="2" style="margin-top:8px" placeholder="${tr('Answer in Japanese…', 'Trả lời bằng tiếng Nhật…')}" oninput="SP.ans[${i}]=this.value">${esc(SP.ans[i] || '')}</textarea>
      <div class="row" style="margin-top:8px;justify-content:flex-end"><button class="chip" onclick="storyListen(${i})">🎤 ${tr('Speak', 'Nói')}</button><button class="chip" onclick="SP.show[${i}]=!SP.show[${i}];render()">${tr('Answer', 'Đáp án')}</button><button class="btn sm soft" ${SP.busy[i] ? 'disabled' : ''} onclick="storyCheck(${i})">${SP.busy[i] ? '<span class="spinner"></span>' : tr('Check', 'Kiểm tra')}</button></div>
      ${SP.show[i] ? `<div class="fb good">${jp(q.a)} ${sayBtn(q.a.replace(/（例）/, ''))}</div>` : ''}
      ${fb ? `<div class="fb ${fb.ok ? 'good' : 'bad'}"><b>${fb.ok ? 'いいね！' : tr('Try this:', 'Thử thế này:')}</b> ${jp(fb.corrected || '')}<ul>${(fb.why || []).map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
    </div>`; }).join('');
  return `<div class="pad">
    <div class="card" style="overflow:hidden"><div style="background:var(--but);padding:12px 14px" class="row">${ic(STORY_ICON[L.n % STORY_ICON.length], 46)}<div><div style="font-size:19px;font-weight:900">${jp(st.title)}</div><div style="font-size:13px;color:var(--butd)">${esc(st.vi || '')}</div></div></div>
      <div class="story">${lines}</div></div>
    <div class="row" style="justify-content:center;gap:10px;margin-top:12px"><span id="sctl">${storyBtn()}</span></div>
    <div style="font-size:12px;color:var(--mut);text-align:center;margin-top:6px">${tr('Tap a sentence to hear it · tap a kanji word for its meaning', 'Chạm câu để nghe · chạm chữ Hán để xem nghĩa')}</div>
    <div class="lbl" style="margin-top:18px">${tr('QUESTIONS', 'CÂU HỎI')}</div>${qs}
  </div>`;
}
function storyBtn() {
  return SP && SP.playing ? `<button class="btn ghost" onclick="SP.playing=false;stopAudio();storyUI()">⏸ ${tr('Pause', 'Dừng')}</button>`
    : `<button class="btn" onclick="storyPlay(SP.pi >= 0 && SP.pi < byN(SP.n).story.lines.length - 1 ? SP.pi : 0)">▶ ${tr('Listen to the story', 'Nghe cả truyện')}</button>`;
}
function storyUI(scroll) {
  document.querySelectorAll('.story .sl').forEach((e, k) => e.classList.toggle('cur', k === SP.pi));
  const c = $('#sctl'); if (c) c.innerHTML = storyBtn();
  if (scroll && SP.pi >= 0) { const el = document.querySelectorAll('.story .sl')[SP.pi]; if (el) { const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > window.innerHeight - 100) window.scrollBy({ top: r.top - window.innerHeight * 0.35, behavior: 'smooth' }); } }
}
function storyOne(k) { SP.playing = false; SP.pi = k; storyUI(); say(byN(SP.n).story.lines[k]); }
function storyPlay(i) {
  const sp = SP, L = byN(sp.n); sp.playing = true;
  const step = k => {
    if (SP !== sp || !sp.playing || V.name !== 'lesson' || V.step !== 'S') return;
    if (k >= L.story.lines.length) { sp.playing = false; sp.pi = -1; storyUI(); markStep(L.n, 'S'); return; }
    sp.pi = k; storyUI(true);
    say(L.story.lines[k], () => setTimeout(() => step(k + 1), 300));
  };
  step(i);
}
function storyListen(i) { listen((t, fin) => { SP.ans[i] = t; const el = $('#sq' + i); if (el) el.value = t; if (fin) storyCheck(i); }); }
async function storyCheck(i) {
  const L = byN(SP.n), q = L.story.q[i];
  if (!(SP.ans[i] || '').trim()) { toast(tr('Say or type your answer first', 'Hãy nói hoặc gõ câu trả lời trước')); return; }
  SP.busy[i] = true; render();
  try { SP.fb[i] = await api('free', { task: `Answer this question about a short story (${L.story.lines.join(' ')}): ${q.q} — model answer: ${q.a}`, grammar: L.grammar.join(' / '), answer: SP.ans[i] }); if (SP.fb[i].ok) markStep(L.n, 'S'); else jarAdd({ type: 'story', n: L.n, q: q.q, a: q.a }); }
  catch (e) { toast(e.message); }
  SP.busy[i] = false; render();
}

// ================= REMIX (AI role-play in Singapore)
let RX = null;
function startRemix(n) {
  const L = byN(n), sp = [...new Set(L.kaiwa.map(l => l.s).filter(Boolean))], me = RUN && RUN.n === n ? RUN.role : defaultRole(L);
  RX = { n, partner: sp.find(s => s !== me) || 'friend', setting: 'My flat in Singapore', msgs: [], busy: false, input: '' };
  go('remix'); rxSend(true);
}
VIEWS.remix = () => {
  const R = RX, L = byN(R.n);
  return `<div class="top">${backBtn(`go('lesson',{n:${R.n},step:'A'})`)}<h2>第${R.n}課 · リミックス</h2><div class="badge">Live</div></div>
  <div class="pad"><div class="row" style="flex-wrap:wrap;gap:6px">${['My flat in Singapore', 'Office', 'Preschool pickup', 'Hawker centre'].map(s => `<button class="chip ${s === R.setting ? 'on' : ''}" onclick="RX.setting='${s}';RX.msgs=[];render();rxSend(true)">${s}</button>`).join('')}</div>
  <div class="card" style="padding:10px 14px;margin-top:10px;font-size:13px;line-height:1.55">${esc(R.partner)} drops into your day. Answer using <b>${esc(L.title)}</b>.</div>
  <div style="margin-top:12px">${R.msgs.map(m => m.role === 'me' ? `<div class="msg me"><div class="bubble">${esc(m.text)}</div></div>` : `<div class="msg">${avatar(R.partner)}<div><div class="bubble" onclick="say(${JSON.stringify(m.text).replace(/"/g, '&quot;')})">${jt(m.text)}</div>${m.english ? `<div class="en">${esc(m.english)}</div>` : ''}${m.tip ? `<div class="fb good" style="margin-top:6px">${ST.hachi(20)} ${esc(m.tip)}</div>` : ''}</div></div>`).join('')}
  ${R.busy ? '<div style="text-align:center"><span class="spinner"></span></div>' : ''}${R.err ? `<div class="fb bad">${esc(R.err)}</div>` : ''}</div>
  <textarea class="inp" id="rxin" rows="2" placeholder="Reply in Japanese…" oninput="RX.input=this.value">${esc(R.input)}</textarea>
  <div class="between" style="margin-top:12px"><span style="width:80px"></span>${micBtn('rxListen(this)')}<button class="btn sm" onclick="rxSend()">Send</button></div></div>`;
};
function rxListen(btn) { btn.classList.add('rec'); listen((t, fin) => { RX.input = t; const el = $('#rxin'); if (el) el.value = t; if (fin) rxSend(); }); }
async function rxSend(first) {
  const R = RX, L = byN(R.n);
  if (!first) { if (!R.input.trim()) return; R.msgs.push({ role: 'me', text: R.input.trim() }); R.input = ''; }
  R.busy = true; R.err = ''; render();
  try {
    const j = await api('remix', { lesson: R.n, title: L.kaiwaTitle, grammar: L.grammar.join(' / '), partner: R.partner, setting: R.setting, messages: R.msgs });
    R.msgs.push({ role: 'ai', text: j.reply, english: j.english, tip: j.tip }); say(j.reply);
  } catch (e) { R.err = e.message; }
  R.busy = false; if (V.name === 'remix') render();
}

// ================= DROPS (Guridori-style: little lessons arrive through the day)
const FORMATS = ['word', 'reibun', 'picture', 'pattern', 'line', 'drill'];
function genDrop(seed) {
  let f = pick(FORMATS.filter(x => x !== S.drops.fmtLast));
  if (S.custom.length && Math.random() < .25) { const c = S.custom.shift(); S.drops.fmtLast = 'snap'; return Object.assign({ id: 'c' + seed + Math.random().toString(36).slice(2, 6) }, c, { type: 'snap' }); }
  S.drops.fmtLast = f;
  const pool = LES.filter(l => lessonDone(l.n)); const L = pick(pool.length > 3 && Math.random() < .7 ? pool : LES);
  const id = f + seed + Math.random().toString(36).slice(2, 6);
  if (f === 'word') { const v = pick(L.vocab); return { id, type: f, n: L.n, w: v.w, r: v.r, e: v.e }; }
  if (f === 'reibun') { const ex = pick(L.reibun.filter(x => x.length > 1).length ? L.reibun.filter(x => x.length > 1) : L.reibun); return { id, type: f, n: L.n, q: ex[0], a: ex.slice(1).join(' ') }; }
  if (f === 'picture') return { id, type: f, n: L.n, img: L.img, task: 'Describe the scene in 1–2 sentences — who is there, what is happening' };
  if (f === 'pattern') { const g = pick(L.grammar); return { id, type: f, n: L.n, g, task: 'Make your own sentence about your life in Singapore with: ' + g }; }
  if (f === 'line') { const ls = L.kaiwa.filter((l, k) => k > 0 && l.t.length > 6); const k = L.kaiwa.indexOf(pick(ls)); return { id, type: f, n: L.n, prev: L.kaiwa[k - 1], cur: L.kaiwa[k] }; }
  const d = pick(L.drills.filter(x => x.items.length)); return { id, type: 'drill', n: L.n, cue: pick(d.items), ex: d };
}
function gramText(d) {
  const L = byN(d.n), i = L.grammar.indexOf(d.g), g = L.g2 && L.g2[i];
  if (!g) return d.g;
  return VI() ? `${g.pv || g.p} — ${g.mv || g.m}` : `${g.p} — ${g.m}`;
}
function makeDrops(force) {
  const now = Date.now(), last = S.drops.last || now;
  let added = 0;
  if (!S.drops.last) { for (let k = 0; k < 3; k++) S.drops.queue.push(genDrop(now + k)); added = 3; }   // welcome drops
  for (let day = -1; day <= 0; day++) for (const t of S.settings.times) {
    const [h, m] = t.split(':').map(Number), d = new Date(); d.setDate(d.getDate() + day); d.setHours(h, m, 0, 0);
    if (d.getTime() > last && d.getTime() <= now) { S.drops.queue.push(genDrop(d.getTime()), genDrop(d.getTime() + 1)); added += 2; }
  }
  if (force) { S.drops.queue.push(genDrop(now)); added++; }
  S.drops.queue = S.drops.queue.slice(-8); S.drops.last = now;
  if (added) save();
  return added;
}
const DLAB = { word: ['ことば', 'var(--pink)', 'var(--rosed)'], reibun: ['例文', 'var(--lavt)', 'var(--lavd)'], picture: ['絵', 'var(--but)', 'var(--butd)'], pattern: ['文型', 'var(--mintt)', 'var(--mintd)'], line: ['会話', 'var(--pink)', 'var(--rosed)'], drill: ['スロット', 'var(--but)', 'var(--butd)'], snap: ['📷 Snap', 'var(--lavt)', 'var(--lavd)'] };
const DS = {};  // per-drop UI state
function dropCard(d) {
  const [lab, bg, fg] = DLAB[d.type] || DLAB.word, st = DS[d.id] || (DS[d.id] = { ans: '', open: false, fb: null, busy: false, err: '' });
  let body = '';
  const inputRow = (ph) => `<textarea class="inp" rows="2" placeholder="${ph}" oninput="DS['${d.id}'].ans=this.value" id="in_${d.id}">${esc(st.ans)}</textarea>
    <div class="row" style="margin-top:8px;justify-content:flex-end"><button class="chip" onclick="dListen('${d.id}')">🎤 Speak</button><button class="btn sm soft" onclick="dCheck('${d.id}')" ${st.busy ? 'disabled' : ''}>${st.busy ? '<span class="spinner"></span>' : 'Check'}</button></div>`;
  const fb = st.fb ? `<div class="fb ${st.fb.ok ? 'good' : 'bad'}"><b>${st.fb.ok ? 'いいね！' : tr('Try this:', 'Thử thế này:')}</b> ${jp(st.fb.corrected || st.fb.model || '')} ${sayBtn(st.fb.corrected || st.fb.model || '')}<div class="kana">${esc(st.fb.kana || '')}</div><div class="en">${esc(st.fb.english || '')}</div><ul>${(st.fb.why || []).map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : st.err ? `<div class="fb bad">${esc(st.err)}</div>` : '';
  if (d.type === 'word') body = `<div class="between"><div style="font-size:30px;font-weight:900">${jp(d.w)}</div>${sayBtn(d.r || d.w)}</div>${st.open ? `<div style="font-size:15px">${esc(d.r)} · ${esc(VI() && VOC[d.w] ? VOC[d.w].vi : d.e)}</div><div style="font-size:12px;color:var(--mut);font-weight:700;margin-top:2px">${esc(hvOf(d.w).toUpperCase())}</div><div class="row" style="margin-top:10px"><button class="btn mintb sm" onclick="dDone('${d.id}',true)">Knew it</button><button class="btn soft sm" onclick="dDone('${d.id}',false)">Jar it</button></div>` : `<div style="font-size:13px;color:var(--mut)">${tr('Say what it means, then flip.', 'Nói nghĩa của từ rồi lật thẻ.')}</div><button class="btn sm" style="margin-top:10px" onclick="DS['${d.id}'].open=true;say('${esc(d.r || d.w)}');render()">Flip</button>`}`;
  if (d.type === 'reibun') body = `<div style="font-size:16px;line-height:1.6">${jt(d.q)} ${sayBtn(d.q)}</div><div style="font-size:13px;color:var(--mut);margin-top:4px">${tr('How does the reply go? Say it, then reveal.', 'Câu đáp là gì? Nói ra rồi xem đáp án.')}</div>${st.open ? `<div class="fb good">${jt(d.a)} ${sayBtn(d.a)}</div><div class="row" style="margin-top:10px"><button class="btn mintb sm" onclick="dDone('${d.id}',true)">Got it</button><button class="btn soft sm" onclick="dDone('${d.id}',false)">Jar it</button></div>` : `<button class="btn sm" style="margin-top:10px" onclick="DS['${d.id}'].open=true;render()">Reveal</button>`}`;
  if (d.type === 'picture') body = `<img class="picimg" src="${d.img}" alt="Scene from lesson ${d.n}" style="max-height:200px;object-fit:contain"><div style="font-size:13px;margin:8px 0">${esc(d.task)}</div>${inputRow('この絵では…')}${fb}`;
  if (d.type === 'pattern') body = `<div style="font-size:14px;line-height:1.55">${esc(gramText(d))}</div><div style="font-size:13px;color:var(--mut);margin:6px 0 8px">${tr('Make your own sentence — about your life in Singapore.', 'Tự đặt câu — về cuộc sống của bạn ở Singapore.')}</div>${inputRow('わたしは…')}${fb}`;
  if (d.type === 'line') body = `<div class="msg">${avatar(d.prev.s)}<div class="bubble">${jt(d.prev.t)}</div></div><div style="font-size:13px;color:var(--mut)">What does <b>${esc(d.cur.s)}</b> say next? <span class="hand">${esc(d.cur.t.slice(0, 2))}…</span></div>${st.open ? `<div class="fb good">${jt(d.cur.t)} ${sayBtn(d.cur.t)}</div><div class="row" style="margin-top:10px"><button class="btn mintb sm" onclick="dDone('${d.id}',true)">Got it</button><button class="btn soft sm" onclick="dDone('${d.id}',false)">Jar it</button></div>` : `<button class="btn sm" style="margin-top:10px" onclick="DS['${d.id}'].open=true;render()">Reveal</button>`}`;
  if (d.type === 'drill') body = `<div style="font-size:13px;color:var(--mut)">例 ${jp(d.ex.cue)} → <span class="hand">${jp(d.ex.ans)}</span></div><div class="reel" style="margin:8px 0"><div class="win">${jp(d.cue)}</div></div>${inputRow('Follow the pattern…')}${fb}`;
  if (d.type === 'snap') body = `<div style="font-size:16px;line-height:1.6">${jp(d.prompt)}</div><div style="font-size:12px;color:var(--mut)">${esc(d.hint || '')}</div>${st.open ? `<div class="fb good">${esc(d.answer)}<div class="en">${esc(d.why || '')}</div></div><div class="row" style="margin-top:10px"><button class="btn mintb sm" onclick="dDone('${d.id}',true)">Got it</button><button class="btn soft sm" onclick="dDone('${d.id}',false)">Jar it</button></div>` : `<button class="btn sm" style="margin-top:10px" onclick="DS['${d.id}'].open=true;render()">Reveal</button>`}`;
  const after = st.fb || st.err ? `<div class="row" style="margin-top:10px"><button class="btn mintb sm" onclick="dDone('${d.id}',${!!(st.fb && st.fb.ok)})">Done</button></div>` : '';
  const DIC = { word: 'dango', reibun: 'taiyaki', picture: 'cotton', pattern: 'apple', line: 'furin', drill: 'shooting', snap: 'poi' };
  return `<div class="drop"><div class="hd" style="background:${bg};color:${fg}"><span class="row" style="gap:6px">${ic(DIC[d.type] || 'dango', 26)}${lab} · L${d.n || '–'}</span><span class="row" style="gap:4px">${[['😴', -1, 'Too easy'], ['😵', 1, 'Too hard']].map(([e, k, t]) => `<button aria-label="${t}" title="${t}" style="border:none;background:none;font-size:16px" onclick="tune(${k})">${e}</button>`).join('')}</span></div><div class="bd">${body}${after}</div></div>`;
}
let SOLO = null;
function showDrop(d, solo) { if (solo) { SOLO = d; go('drops', { solo: true }); } }
VIEWS.drops = () => {
  makeDrops();
  const list = V.solo && SOLO ? [SOLO] : S.drops.queue;
  return `<div class="top">${backBtn()}<h2>屋台ドロップ</h2><div class="badge">${list.length}</div></div>
  <div class="pad" style="margin-bottom:12px"><div class="card row" style="padding:12px 14px;background:var(--but)">${ST.hachi(40)}<div style="font-size:13px;line-height:1.5">${tr('Little lessons from Hachi arrive at', 'Bài học nhỏ từ Hachi đến lúc')} <b>${S.settings.times.join(' · ')}</b>${tr(', mixed from lessons 30–50 — a different kind each time.', ', trộn từ bài 30–50 — mỗi lần một kiểu.')}</div></div></div>
  ${list.map(dropCard).join('') || `<div class="pad" style="text-align:center;color:var(--mut);margin:24px 0">${ST.lantern(36)}<div style="margin-top:8px">${tr('All caught up. Next drop at', 'Xong hết rồi. Lần tới lúc')} ${nextDropTime()}.</div></div>`}
  <div class="pad row" style="justify-content:center;gap:8px;flex-wrap:wrap"><button class="btn soft sm" onclick="makeDrops(true);V.solo=false;render()">${tr('One more now', 'Thêm một món')}</button><button class="btn ghost sm" onclick="$('#snap').click()">📷 ${tr('Snap a page', 'Chụp trang sách')}</button><input type="file" id="snap" accept="image/*" class="hide" onchange="snapPage(this)"></div>`;
};
function dListen(id) { listen((t, fin) => { DS[id].ans = t; const el = $('#in_' + id); if (el) el.value = t; if (fin) dCheck(id); }); }
async function dCheck(id) {
  const d = findDrop(id), st = DS[id]; if (!st.ans.trim()) { toast('Say or type something first'); return; }
  st.busy = true; render();
  try {
    const L = byN(d.n);
    if (d.type === 'drill') st.fb = await api('check', { lesson: d.n, grammar: L.grammar.join(' / '), exCue: d.ex.cue, exAns: d.ex.ans, cue: d.cue, answer: st.ans });
    else st.fb = await api('free', { task: d.task, grammar: d.type === 'pattern' ? d.g : L.grammar.join(' / '), answer: st.ans, image: d.type === 'picture' ? location.origin + '/' + d.img : '' });
    st.err = '';
  } catch (e) { st.err = e.message; }
  st.busy = false; render();
}
const findDrop = id => (SOLO && SOLO.id === id) ? SOLO : S.drops.queue.find(x => x.id === id);
function dDone(id, ok) {
  const d = findDrop(id), st = DS[id] || {};
  if (!ok) jarAdd({ type: d.type, n: d.n, q: d.type === 'word' ? d.w : d.type === 'reibun' ? d.q : d.type === 'line' ? d.prev.s + '：' + d.prev.t + '\n' + d.cur.s + '：…' : d.type === 'snap' ? d.prompt : d.cue || d.task, a: d.type === 'word' ? d.r + ' · ' + d.e : d.type === 'reibun' ? d.a : d.type === 'line' ? d.cur.t : d.type === 'snap' ? d.answer : (st.fb && (st.fb.corrected || st.fb.model)) || '' });
  bumpStreak();
  if (SOLO && SOLO.id === id) { SOLO = null; go('home'); toast(ok ? 'Nice — sneaky review done' : 'Into the jar'); return; }
  S.drops.queue = S.drops.queue.filter(x => x.id !== id); delete DS[id]; save(); render();
}
function tune(k) {
  const d = Math.max(0, Math.min(2, S.settings.diff + k));
  if (d === S.settings.diff) { toast(k > 0 ? 'Already on the gentlest setting' : 'Already on the hardest setting'); return; }
  S.settings.diff = d; save(); toast(['Easier from now on: longer hints, fewer slots', 'Just right: normal hints', 'Harder from now on: no hints, more slots'][d]);
}
async function snapPage(inp) {
  const f = inp.files && inp.files[0]; if (!f) return;
  toast('Hachi is reading your page…', 4000);
  const img = await new Promise(res => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), sc = Math.min(1, 1600 / Math.max(im.width, im.height)); c.width = im.width * sc; c.height = im.height * sc; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .85)); }; im.src = r.result; }; r.readAsDataURL(f); });
  try {
    const j = await api('snap', { image: img });
    (j.drops || []).forEach(x => S.drops.queue.unshift(Object.assign({ id: 's' + Math.random().toString(36).slice(2), type: 'snap', n: 0 }, x)));
    save(); toast(`${(j.drops || []).length} drops from “${j.title || 'your page'}”`); render();
  } catch (e) { toast(e.message, 4000); }
  inp.value = '';
}

// ================= JAR (spaced review)
const BOX = [0, 1, 3, 7, 14, 30];
function jarAdd(it) {
  if (S.jar.some(j => j.q === it.q && j.a === it.a)) return;
  S.jar.push(Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), box: 0, due: addDays(1) }, it)); save();
}
let JR = null;
VIEWS.jar = () => {
  const due = S.jar.filter(j => j.due <= dkey());
  if (!JR || JR.done) JR = { list: shuffle(due).map(j => j.id), i: 0, open: false };
  const id = JR.list[JR.i], it = S.jar.find(j => j.id === id);
  const counts = BOX.map((_, b) => S.jar.filter(j => j.box === b).length);
  return `<div class="top">${backBtn()}<h2>まちがい瓶</h2><div class="badge">${due.length} due</div></div>
  <div class="pad">
    <div class="card row" style="padding:12px 14px;background:var(--mint)">${ST.kakigori(40)}<div style="font-size:13px;line-height:1.5">${tr('Every miss lands here and comes back after 1, 3, 7, 14 and 30 days until it sticks.', 'Câu nào sai sẽ vào đây và quay lại sau 1, 3, 7, 14, 30 ngày cho đến khi nhớ.')}<div style="margin-top:4px;color:var(--mintd);font-weight:700">${counts.map((c, b) => `${['new', '1d', '3d', '1w', '2w', '1m'][b]} ${c}`).join(' · ')}</div></div></div>
    ${it ? `<div class="card" style="padding:16px;margin-top:14px">
      <div class="between"><span class="chip pink">L${it.n || '–'} · ${esc(it.type)}</span><span style="font-size:12px;color:var(--mut)">${JR.i + 1} / ${JR.list.length}</span></div>
      ${it.ex ? `<div style="font-size:12px;color:var(--mut);margin-top:10px">例 ${esc(it.ex)}</div>` : ''}
      <div style="font-size:18px;line-height:1.6;margin-top:10px;white-space:pre-line">${jt(it.q)}</div>
      ${JR.open ? `<div class="fb good" style="font-size:16px">${jt(it.a)} ${sayBtn(String(it.a).split(' · ')[0])}</div><div class="row" style="margin-top:12px"><button class="btn mintb" style="flex:1" onclick="jarRate(true)">Got it</button><button class="btn soft" style="flex:1" onclick="jarRate(false)">Again</button></div>`
        : `<div style="font-size:13px;color:var(--mut);margin-top:8px">${tr('Say the answer out loud, then check.', 'Nói to câu trả lời rồi kiểm tra.')}</div><button class="btn" style="width:100%;margin-top:12px" onclick="JR.open=true;render()">Show</button>`}
    </div>` : `<div style="text-align:center;margin:30px 0;color:var(--mut)">${ST.goldfish(56)}<div style="margin-top:8px">${tr('Nothing due — the jar is resting.', 'Hôm nay không có gì cần ôn.')}</div></div>`}
  </div>`;
};
function jarRate(ok) {
  const it = S.jar.find(j => j.id === JR.list[JR.i]);
  if (it) {
    if (ok && it.box === BOX.length - 1) S.jar = S.jar.filter(j => j !== it);   // remembered for a month: out of the jar
    else { it.box = ok ? Math.min(BOX.length - 1, it.box + 1) : 0; it.due = addDays(ok ? BOX[it.box] : 1); }
  }
  bumpStreak(); save();
  JR.i++; JR.open = false; if (JR.i >= JR.list.length) { JR.done = true; toast('Jar cleared for today 🎐'); }
  render();
}

// ================= ASK HACHI (a sheet over any screen, so the lesson stays visible)
let AK = { msgs: [], input: '', busy: false, ctx: 0, open: false };
function lessonCtx() {
  const L = byN(V.n || AK.ctx || todaysLesson().n);
  let here = '';
  if (V.name === 'lesson' && V.step === 'A' && RUN && RUN.lines[RUN.mode === 'listen' ? Math.max(RUN.pi, 0) : RUN.i]) { const l = RUN.lines[RUN.mode === 'listen' ? Math.max(RUN.pi, 0) : RUN.i]; here = `She is on the 会話, line: ${l.s}：${l.t}`; }
  if (V.name === 'lesson' && V.step === 'B' && BS && BS.items[BS.i]) { const it = BS.items[BS.i], d = L.drills[it.di]; here = `She is on a drill. Pattern: ${d.cue} → ${d.ans}. Cue: ${it.cue}`; }
  if (V.name === 'lesson' && V.step === 'C' && RUN && RUN.kind === 'C') here = `She is doing a 練習C errand: ${RUN.lines.map(l => l.s + '：' + l.t).join(' / ')}`;
  return `Lesson ${L.n}: ${L.title}. Grammar: ${L.grammar.join(' / ')}. ${here}`;
}
function askAbout(n) { AK.ctx = n; openAsk(); }
function openAsk() { AK.open = true; drawAsk(); }
function closeAsk() { AK.open = false; const x = $('#asksheet'); if (x) x.remove(); }
function drawAsk() {
  let box = $('#asksheet');
  if (!AK.open) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'asksheet'; box.className = 'asksheet'; document.body.appendChild(box); }
  const L = byN(V.n || AK.ctx || todaysLesson().n);
  const sugg = [tr(`Explain this line`, `Giải thích câu này`), tr(`Why this form here?`, `Sao lại dùng thể này?`), tr(`Give me 2 more examples`, `Cho mình thêm 2 ví dụ`)];
  box.innerHTML = `<div class="between" style="margin-bottom:8px"><div class="row" style="gap:8px">${ST.hachi(30)}<b>${tr('Ask Hachi', 'Hỏi Hachi')}</b><span class="chip pink" style="font-size:11px;padding:3px 8px">L${L.n}</span></div><button class="icon" style="width:36px;height:36px" aria-label="Close" onclick="closeAsk()">✕</button></div>
    <div class="askmsgs" id="askmsgs">${AK.msgs.map(m => m.role === 'me' ? `<div class="msg me"><div class="bubble">${esc(m.text)}</div></div>` : `<div class="msg"><div class="bubble" style="white-space:pre-wrap;max-width:100%">${jp(m.text)}</div></div>`).join('') || `<div style="font-size:13px;color:var(--mut)">${tr('Ask about anything on this screen — I can see which lesson and line you are on.', 'Hỏi bất cứ điều gì trên màn hình này — mình biết bạn đang ở bài và câu nào.')}</div>`}${AK.busy ? '<div style="text-align:center"><span class="spinner"></span></div>' : ''}</div>
    ${!AK.msgs.length ? `<div class="row" style="flex-wrap:wrap;gap:6px;margin:8px 0">${sugg.map(q => `<button class="chip" onclick="AK.input=${esc(JSON.stringify(q))};askSend()">${esc(q)}</button>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:8px"><textarea class="inp" id="akin" rows="1" placeholder="${tr('Type your question…', 'Gõ câu hỏi…')}" oninput="AK.input=this.value">${esc(AK.input)}</textarea><button class="btn sm" onclick="askSend()">${tr('Ask', 'Hỏi')}</button></div>`;
  const m = $('#askmsgs'); if (m) m.scrollTop = m.scrollHeight;
}
async function askSend() {
  if (!AK.input.trim()) return;
  AK.msgs.push({ role: 'me', text: AK.input.trim() }); AK.input = ''; AK.busy = true; drawAsk();
  try { const j = await api('ask', { messages: AK.msgs, context: lessonCtx() }); AK.msgs.push({ role: 'ai', text: j.reply }); }
  catch (e) { AK.msgs.push({ role: 'ai', text: '（' + e.message + '）' }); }
  AK.busy = false; drawAsk();
}

// ================= TALK WITH HACHI
// Live call (default): OpenAI Realtime over WebRTC — speech in, speech out, you can interrupt.
// Turn-by-turn (fallback): speech recognition → Claude → ElevenLabs voice.
let TK = { msgs: [], topic: 'lesson', busy: false, listening: false, auto: true, heard: '', err: '', engine: 'live', live: '', muted: false };
let LIVE = null, liveTick = null, liveDraw = 0;
const mmss = ms => { const t = Math.floor(ms / 1000); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
VIEWS.ask = () => {
  const L = todaysLesson();
  const topics = [['lesson', tr(`Today's lesson (L${L.n})`, `Bài hôm nay (L${L.n})`)], ['day', tr('My day', 'Một ngày của mình')], ['family', tr('Family & weekend', 'Gia đình & cuối tuần')], ['work', tr('Work in Singapore', 'Công việc ở Singapore')]];
  const live = TK.engine === 'live';
  const bubbles = TK.msgs.map(m => m.role === 'me'
    ? `<div class="msg me"><div><div class="bubble">${m.text ? jp(m.text) : '<span class="spinner" style="width:14px;height:14px"></span>'}</div>${m.tip ? `<div class="fb good" style="margin-top:6px;max-width:290px">${esc(m.tip)}</div>` : ''}</div></div>`
    : `<div class="msg"><div style="flex:none">${ST.hachi(32)}</div><div><div class="bubble" ${live ? '' : `onclick="say(${esc(JSON.stringify(m.text))})"`}>${jt(m.text)}</div>${m.tip ? `<div class="fb good" style="margin-top:6px">${esc(m.tip)}</div>` : ''}</div></div>`).join('');
  const intro = `<div class="card row" style="padding:14px">${ST.hachi(48)}<div style="font-size:14px;line-height:1.55">${live
    ? tr('A real call: Hachi talks, you answer whenever you like, and you can cut in. Tips for anything you could say better appear under your lines.', 'Gọi như thật: Hachi nói, bạn trả lời lúc nào cũng được và có thể ngắt lời. Góp ý cho câu của bạn hiện ngay bên dưới.')
    : tr('Tap the mic and Hachi starts. Answer out loud; he listens again after each reply.', 'Chạm mic để Hachi bắt đầu. Bạn trả lời thành tiếng; sau mỗi câu Hachi sẽ nghe tiếp.')}</div></div>`;
  const controls = live
    ? `<button class="mic ${TK.live === 'on' ? 'rec' : ''}" style="${TK.live === 'on' ? 'background:#D9534F;box-shadow:0 6px 0 #A33A37' : 'background:var(--mintd);box-shadow:0 6px 0 #1F5A44'}" aria-label="${TK.live ? 'End call' : 'Start call'}" onclick="${TK.live ? 'liveStop(true)' : 'liveStart()'}">${TK.live === 'connecting' ? '<span class="spinner"></span>' : TK.live === 'on' ? '<svg width="30" height="30" viewBox="0 0 24 24" fill="#fff"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>' : '<svg width="30" height="30" viewBox="0 0 24 24" fill="#fff"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>'}</button>
       <div style="font-size:13px;color:var(--mut)">${TK.live === 'on' ? tr('On a call', 'Đang gọi') + ' · <span id="livetime">' + mmss(Date.now() - LIVE.start) + '</span>' : TK.live === 'connecting' ? tr('Connecting…', 'Đang kết nối…') : tr('Start a call with Hachi', 'Gọi cho Hachi')}</div>
       <div class="row">${TK.live === 'on' ? `<button class="chip ${TK.muted ? 'on' : ''}" onclick="liveMute()">${TK.muted ? '🔇 ' + tr('Muted', 'Đã tắt mic') : '🎙 ' + tr('Mute', 'Tắt mic')}</button>` : ''}${TK.msgs.length && !TK.live ? `<button class="chip" onclick="TK.msgs=[];render()">${tr('Clear', 'Xoá')}</button>` : ''}</div>`
    : `<button class="mic ${TK.listening ? 'rec' : ''}" aria-label="Talk" onclick="talkTap()">${ICO.mic}</button>
       <div style="font-size:13px;color:var(--mut)">${TK.listening ? tr('Listening… speak now', 'Đang nghe… nói đi') : TK.busy ? tr('Hachi is thinking…', 'Hachi đang nghĩ…') : tr('Tap to talk', 'Chạm để nói')}</div>
       <div class="row"><button class="chip ${TK.auto ? 'on' : ''}" onclick="TK.auto=!TK.auto;render()">${tr('Hands-free', 'Rảnh tay')}: ${TK.auto ? tr('on', 'bật') : tr('off', 'tắt')}</button>${TK.msgs.length ? `<button class="chip" onclick="TK.msgs=[];stopTalk();render()">${tr('New chat', 'Cuộc mới')}</button>` : ''}</div>`;
  return `<div class="top">${backBtn()}<h2>${tr('Talk with Hachi', 'Nói chuyện với Hachi')}</h2><button class="badge" style="border:none" onclick="openAsk()">${tr('Type a question', 'Hỏi bằng chữ')}</button></div>
  <div class="pad">
    <div class="row" style="gap:6px;margin-bottom:8px">${[['live', tr('📞 Live call', '📞 Gọi trực tiếp')], ['claude', tr('💬 Turn by turn', '💬 Từng lượt')]].map(([k, l]) => `<button class="chip ${TK.engine === k ? 'on' : ''}" onclick="if(!TK.live){TK.engine='${k}';TK.msgs=[];stopTalk();render()}">${l}</button>`).join('')}</div>
    <div class="row" style="flex-wrap:wrap;gap:6px">${topics.map(([k, l]) => `<button class="chip ${TK.topic === k ? 'on' : 'mint'}" onclick="if(!TK.live){TK.topic='${k}';TK.msgs=[];stopTalk();render()}">${l}</button>`).join('')}</div>
    <div style="margin-top:12px" id="tkmsgs">${bubbles || intro}
    ${TK.heard ? `<div class="msg me"><div class="bubble blank">${esc(TK.heard)}</div></div>` : ''}
    ${TK.busy ? '<div style="text-align:center;margin:8px"><span class="spinner"></span></div>' : ''}${TK.err ? `<div class="fb bad">${esc(TK.err)}</div>` : ''}</div>
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:16px">${controls}</div>
    ${(S.talks || []).length && !TK.live ? `<div class="lbl" style="margin-top:22px">${tr('PAST CONVERSATIONS', 'CÁC CUỘC TRÒ CHUYỆN TRƯỚC')}</div>
      ${(S.talks || []).slice(0, 20).map(t => { const d = new Date(t.date), tips = t.msgs.filter(m => m.tip).length; return `<button class="vrow" style="margin-bottom:6px;align-items:center" onclick="openTalk('${t.id}')"><span style="font-size:13px;font-weight:800">${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</span><span style="font-size:12px;color:var(--mut)">${t.engine === 'live' ? '📞 ' + mmss(t.ms) : '💬'} · ${esc(talkTopicName(t))}</span><span style="flex:1;text-align:right;font-size:12px;color:var(--mintd);font-weight:800">${tips ? tips + tr(' tips', ' góp ý') : ''}</span></button>`; }).join('')}` : ''}
  </div>`;
};
function talkTopicName(t) { return { lesson: tr('Lesson ', 'Bài ') + t.lesson, day: tr('My day', 'Một ngày'), family: tr('Family', 'Gia đình'), work: tr('Work', 'Công việc') }[t.topic] || ''; }
function openTalk(id) {
  const t = (S.talks || []).find(x => x.id === id); if (!t) return;
  const box = document.createElement('div'); box.className = 'sheet'; box.onclick = ev => { if (ev.target === box) box.remove(); };
  const draw = busy => {
    box.innerHTML = `<div class="in">
      <div class="between"><b>${new Date(t.date).toLocaleString(VI() ? 'vi-VN' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(talkTopicName(t))}</b><button class="icon" aria-label="Close" onclick="this.closest('.sheet').remove()">✕</button></div>
      ${t.summary ? `<div class="fb good" style="white-space:pre-wrap">${jp(t.summary)}</div>` : `<button class="btn soft sm" style="margin-top:10px" ${busy ? 'disabled' : ''} onclick="summTalk('${t.id}')">${busy ? '<span class="spinner"></span>' : '✨ ' + tr('Summary & what to practise', 'Tóm tắt & điểm cần luyện')}</button>`}
      <div style="margin-top:12px">${t.msgs.map(m => m.role === 'me' ? `<div class="msg me"><div><div class="bubble">${jp(m.text)}</div>${m.tip ? `<div class="fb good" style="margin-top:6px;max-width:290px">${esc(m.tip)}</div>` : ''}</div></div>` : `<div class="msg"><div style="flex:none">${ST.hachi(28)}</div><div class="bubble">${jt(m.text)}</div></div>`).join('')}</div>
      <div class="row" style="margin-top:12px"><button class="btn ghost sm" onclick="copyTalk('${t.id}')">${tr('Copy transcript', 'Sao chép')}</button><button class="btn ghost sm" onclick="if(confirm('${tr('Delete this conversation?', 'Xoá cuộc trò chuyện này?')}')){S.talks=S.talks.filter(x=>x.id!=='${t.id}');save();this.closest('.sheet').remove();render()}">${tr('Delete', 'Xoá')}</button></div>
    </div>`;
  };
  box._draw = draw; box.id = 'talksheet'; document.body.appendChild(box); draw(false); fillTr();
}
async function summTalk(id) {
  const t = S.talks.find(x => x.id === id), box = $('#talksheet'); if (box) box._draw(true);
  try {
    const j = await api('summary', { transcript: t.msgs.map(m => (m.role === 'me' ? 'Hoàng Anh' : 'Hachi') + '：' + m.text + (m.tip ? '  [tip: ' + m.tip + ']' : '')).join('\n') });
    t.summary = j.summary; save();
  } catch (e) { toast(e.message); }
  if (box && box.isConnected) box._draw(false);
}
function copyTalk(id) {
  const t = S.talks.find(x => x.id === id);
  const txt = t.msgs.map(m => (m.role === 'me' ? 'Hoàng Anh' : 'Hachi') + '：' + m.text + (m.tip ? '\n   → ' + m.tip : '')).join('\n') + (t.summary ? '\n\n' + t.summary : '');
  navigator.clipboard.writeText(txt).then(() => toast(tr('Copied', 'Đã sao chép'))).catch(() => prompt('', txt));
}

// ---- live call (OpenAI Realtime, WebRTC)
async function liveStart() {
  if (LIVE) return;
  TK.err = ''; TK.live = 'connecting'; TK.msgs = []; render();
  const audio = new Audio(); audio.autoplay = true; audio.setAttribute('playsinline', ''); audio.play().catch(() => {});   // unlock while we still have the tap
  let pc, stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const L = todaysLesson();
    const r = await fetch('/api/realtime', { method: 'POST', headers: { 'content-type': 'application/json', 'x-passcode': S.settings.pass || '' }, body: JSON.stringify({ topic: TK.topic, lesson: L.n, title: L.title, grammar: L.grammar.join(' / '), diff: S.settings.diff }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 501 ? tr('Add OPENAI_API_KEY on Vercel to use live calls.', 'Cần thêm OPENAI_API_KEY trên Vercel để gọi trực tiếp.') : r.status === 401 && j.error === 'passcode' ? tr('Passcode needed — add it in Settings.', 'Cần mã — thêm trong Cài đặt.') : (j.error || 'Error ' + r.status));
    pc = new RTCPeerConnection();
    pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}); };
    stream.getTracks().forEach(t => pc.addTrack(t, stream));
    const dc = pc.createDataChannel('oai-events');
    dc.onmessage = e => { try { liveEvent(JSON.parse(e.data)); } catch (x) {} };
    dc.onopen = () => dc.send(JSON.stringify({ type: 'response.create' }));   // Hachi says hello first
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
    const sr = await fetch('https://api.openai.com/v1/realtime/calls', { method: 'POST', body: offer.sdp, headers: { Authorization: 'Bearer ' + j.key, 'Content-Type': 'application/sdp' } });
    if (!sr.ok) throw new Error('OpenAI ' + sr.status + ' ' + (await sr.text()).slice(0, 120));
    await pc.setRemoteDescription({ type: 'answer', sdp: await sr.text() });
    LIVE = { pc, dc, stream, audio, start: Date.now(), items: {} };
    TK.live = 'on'; TK.muted = false; bumpStreak(); render();
    liveTick = setInterval(() => {
      const el = $('#livetime'); if (el && LIVE) el.textContent = mmss(Date.now() - LIVE.start);
      if (LIVE && Date.now() - LIVE.start > 15 * 60000) { liveStop(true); toast(tr('Call ended after 15 minutes', 'Cuộc gọi tự kết thúc sau 15 phút')); }
    }, 1000);
    pc.onconnectionstatechange = () => { if (['failed', 'disconnected', 'closed'].includes(pc.connectionState) && LIVE) { liveStop(); TK.err = tr('The call dropped.', 'Cuộc gọi bị ngắt.'); render(); } };
  } catch (e) {
    try { pc && pc.close(); } catch (x) {} if (stream) stream.getTracks().forEach(t => t.stop());
    LIVE = null; TK.live = ''; TK.err = e.name === 'NotAllowedError' ? tr('Allow the microphone to talk with Hachi.', 'Hãy cho phép dùng micro để nói với Hachi.') : e.message; render();
  }
}
// ---- saved conversations (kept on this phone; included in Settings → backup)
function saveTalk(engine, ms) {
  const msgs = TK.msgs.filter(m => m.text && m.text !== '…').map(m => ({ role: m.role, text: m.text, tip: m.tip || '' }));
  if (msgs.filter(m => m.role === 'me').length < 1) return;
  S.talks = S.talks || [];
  const id = TK.saveId || ('t' + Date.now());
  const rec = { id, date: new Date().toISOString(), topic: TK.topic, lesson: todaysLesson().n, engine, ms: ms || 0, msgs };
  const i = S.talks.findIndex(x => x.id === id);
  if (i >= 0) S.talks[i] = Object.assign(S.talks[i], rec); else S.talks.unshift(rec);
  S.talks = S.talks.slice(0, 60); TK.saveId = id; save();
}
function tipToJar(said, tip) { jarAdd({ type: 'talk', n: todaysLesson().n, q: said, a: tip }); }
function liveStop(byUser) {
  if (LIVE) saveTalk('live', Date.now() - LIVE.start);
  TK.saveId = null;
  clearInterval(liveTick); liveTick = null;
  if (LIVE) { try { LIVE.dc.close(); } catch (e) {} try { LIVE.pc.close(); } catch (e) {} LIVE.stream.getTracks().forEach(t => t.stop()); try { LIVE.audio.pause(); } catch (e) {} }
  LIVE = null; TK.live = '';
  if (byUser) render();
}
function liveMute() { if (!LIVE) return; TK.muted = !TK.muted; LIVE.stream.getAudioTracks().forEach(t => t.enabled = !TK.muted); render(); }
function liveMsg(id, role) {
  let m = TK.msgs.find(x => x.id === id);
  if (!m) { m = { id, role, text: '' }; TK.msgs.push(m); }
  return m;
}
function liveRedraw() { if (liveDraw) return; liveDraw = requestAnimationFrame(() => { liveDraw = 0; if (V.name === 'ask') { render(); window.scrollTo(0, document.body.scrollHeight); } }); }
function liveEvent(ev) {
  const t = ev.type || '';
  if (t === 'input_audio_buffer.committed' && ev.item_id) { liveMsg(ev.item_id, 'me'); liveRedraw(); }
  else if (t === 'conversation.item.input_audio_transcription.completed') {
    const m = liveMsg(ev.item_id, 'me'); m.text = (ev.transcript || '').trim() || '…'; liveRedraw();
    if (m.text.length > 1) liveTip(m);
  }
  else if (/^response\.(output_)?audio_transcript\.delta$/.test(t)) { const m = liveMsg(ev.item_id || ev.response_id, 'ai'); m.text += ev.delta || ''; liveRedraw(); }
  else if (/^response\.(output_)?audio_transcript\.done$/.test(t)) { const m = liveMsg(ev.item_id || ev.response_id, 'ai'); m.text = ev.transcript || m.text; liveRedraw(); }
  else if (t === 'error') { TK.err = (ev.error && ev.error.message) || 'Error'; liveRedraw(); }
}
async function liveTip(m) {
  try {
    const L = todaysLesson();
    const ctx = TK.msgs.filter(x => x.text).slice(-6).map(x => (x.role === 'me' ? 'Her' : 'Hachi') + ': ' + x.text).join('\n');
    const j = await api('tip', { said: m.text, context: ctx, grammar: TK.topic === 'lesson' ? L.grammar.join(' / ') : '' });
    if (j.tip) { m.tip = j.tip; tipToJar(m.text, j.tip); saveTalk('live', LIVE ? Date.now() - LIVE.start : 0); liveRedraw(); }
  } catch (e) {}
}

// ---- turn by turn (Claude)
function stopTalk() { if (TK.engine === 'claude') TK.saveId = null; TK.listening = false; TK.heard = ''; if (rec) { try { rec.abort(); } catch (e) {} } stopAudio(); }
function talkTap() {
  if (TK.listening) { stopTalk(); render(); return; }
  if (!TK.msgs.length) return talkSend(true);
  talkListen();
}
function talkListen() {
  if (V.name !== 'ask') return;
  TK.heard = ''; TK.listening = true; render();
  const ok = listen((t, fin) => { TK.heard = t; if (fin) { TK.listening = false; talkSend(false); } else render(); });
  if (!ok) { TK.listening = false; render(); }
}
async function talkSend(first) {
  const L = todaysLesson();
  if (!first) { if (!TK.heard.trim()) { render(); return; } TK.msgs.push({ role: 'me', text: TK.heard.trim() }); TK.heard = ''; }
  TK.busy = true; TK.err = ''; render();
  try {
    const j = await api('talk', { topic: TK.topic, lesson: L.n, title: L.title, grammar: L.grammar.join(' / '), messages: TK.msgs });
    TK.msgs.push({ role: 'ai', text: j.reply, tip: j.tip }); TK.busy = false;
    if (j.tip && !first) tipToJar(TK.msgs[TK.msgs.length - 2].text, j.tip);
    saveTalk('claude'); render();
    window.scrollTo(0, document.body.scrollHeight);
    say(j.reply, () => { if (TK.auto && V.name === 'ask' && !TK.busy) setTimeout(talkListen, 250); });
  } catch (e) { TK.busy = false; TK.err = e.message; render(); }
}

// ================= SETTINGS
VIEWS.settings = () => {
  const s = S.settings;
  return `<div class="top">${backBtn()}<h2>設定</h2><div class="badge">${ST.uchiwa(14)}</div></div>
  <div class="pad">
    <div class="lbl">PASSCODE (matches APP_PASSCODE on Vercel)</div>
    <input class="inp" type="password" value="${esc(s.pass)}" onchange="S.settings.pass=this.value;save();toast('Saved')">
    <div class="lbl">${tr('EXPLANATIONS IN', 'NGÔN NGỮ GIẢI THÍCH')}</div>
    <div class="row">${[['en', 'English'], ['vi', 'Tiếng Việt']].map(([k, l]) => `<button class="chip ${s.lang === k ? 'on' : ''}" onclick="S.settings.lang='${k}';save();render()">${l}</button>`).join('')}</div>
    <div class="lbl">LEVEL</div>
    <div class="row">${['Gentle', 'Just right', 'Push me'].map((l, k) => `<button class="chip ${s.diff === k ? 'on' : ''}" onclick="S.settings.diff=${k};save();render()">${l}</button>`).join('')}</div>
    <div style="font-size:12px;color:var(--mut);margin-top:6px">${tr('Grammar, word meanings and Hachi all switch.', 'Ngữ pháp, nghĩa từ và Hachi đều đổi theo.')} Changes the hints in A, how many slots B spins, and how Hachi talks. You can also tap 😴 / 😵 on any drop.</div>
    <div class="lbl">DROP TIMES</div>
    <div class="row">${s.times.map((t, k) => `<input class="inp" type="time" value="${t}" style="flex:1" onchange="S.settings.times[${k}]=this.value;save()">`).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="chip ${s.remind ? 'on' : ''}" onclick="toggleRemind()">🔔 Remind me at drop times</button></div>
    <div style="font-size:12px;color:var(--mut);margin-top:6px;line-height:1.5">Reminders show while the app is open or in the background on your phone (add it to your Home Screen). Drops that arrive while it’s closed wait for you here.</div>
    <div class="lbl">AUDIO</div>
    <div class="row"><button class="chip ${s.slow ? 'on' : ''}" onclick="S.settings.slow=!S.settings.slow;save();render()">🐢 Slower audio</button></div>
    <div class="lbl">PROGRESS</div>
    <div class="row" style="flex-wrap:wrap"><button class="btn ghost sm" onclick="exportProg()">Copy backup</button><button class="btn ghost sm" onclick="importProg()">Restore backup</button></div>
  </div>`;
};
function toggleRemind() {
  if (S.settings.remind) { S.settings.remind = false; save(); render(); return; }
  if (!('Notification' in window)) { toast('Notifications need the Home Screen app on iPhone'); return; }
  Notification.requestPermission().then(p => { S.settings.remind = p === 'granted'; save(); render(); if (p !== 'granted') toast('Notifications not allowed'); });
}
function exportProg() { const t = JSON.stringify(S); navigator.clipboard.writeText(t).then(() => toast('Backup copied — paste it into Notes')).catch(() => prompt('Copy this backup', t)); }
function importProg() { const t = prompt('Paste a backup'); if (!t) return; try { S = Object.assign(structuredClone(DEF), JSON.parse(t)); save(); toast('Restored'); render(); } catch (e) { toast('That backup didn’t parse'); } }

// drop reminders while open
setInterval(() => {
  const n = makeDrops();
  if (n && S.settings.remind && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification('My Nihongo', { body: 'ハチ: a new drop arrived 🏮', icon: 'img/icon.png' }); } catch (e) {}
  }
  if (n && V.name === 'home') render();
}, 60000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

render();

import { checkPass, ask, parseJson } from "./_anthropic.js";

// One endpoint for every AI feature. body.mode picks the job.
const LANGS = { en: "English", vi: "Vietnamese" };
const clip = (s, n) => String(s ?? "").slice(0, n);

function level(d) {
  return d === 0 ? "Keep Japanese simple (N4) and explanations gentle."
    : d === 2 ? "Push a little: natural N3-level Japanese, fewer hints."
    : "Natural N4 Japanese with the odd N3 touch.";
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!checkPass(req, res)) return;
  const b = req.body || {};
  const lang = LANGS[b.lang] || "English";
  const lv = level(Number(b.diff ?? 1));
  const hint = b.lang === "vi" ? " The learner is Vietnamese: where it helps, point out the Hán Việt reading or a Vietnamese word with the same root (e.g. 準備 = chuẩn bị), and how usage differs." : "";
  try {
    switch (b.mode) {
      case "check": {
        // A drill answer. Guridori-style: always explain why, even when it is right.
        const q = `You are Hachi, a cheerful shiba-inu Japanese tutor. The learner (around N4, Minna no Nihongo II, lesson ${clip(b.lesson, 4)}) is practising: ${clip(b.grammar, 500)}.
Pattern example: "${clip(b.exCue, 200)}" → "${clip(b.exAns, 300)}"
Cue they transformed: "${clip(b.cue, 300)}"
Their answer (may come from speech recognition, so ignore small kanji/kana or punctuation differences): "${clip(b.answer, 400)}"
${hint}
Reply with JSON only: {"ok": true if the answer correctly follows the pattern with natural Japanese, "model": "the model answer following the pattern exactly", "kana": "reading of the model answer in hiragana", "english": "English translation of the model answer", "why": ["2-3 short notes in ${lang}: why the model works (even if they were right), the key form change, and one related tip or common confusion"]}`;
        return res.json(parseJson(await ask(q, 900)));
      }
      case "free": {
        // Their own sentence with a target pattern, or a picture description.
        const content = [];
        if (b.image) content.push({ type: "image", source: { type: "url", url: clip(b.image, 500) } });
        content.push({ type: "text", text: `You are Hachi, a cheerful shiba-inu Japanese tutor. ${lv}
Task the learner was given: ${clip(b.task, 400)}
Target grammar: ${clip(b.grammar, 400)}
Their Japanese (may come from speech recognition): "${clip(b.answer, 500)}"
${hint}
Reply with JSON only: {"ok": true if natural and correct, "corrected": "natural corrected version (keep theirs if already good)", "kana": "hiragana reading of corrected", "english": "English meaning", "why": ["2-3 short notes in ${lang}: what works, what was fixed and why, one similar word or nuance worth knowing"]}` });
        return res.json(parseJson(await ask(content, 900)));
      }
      case "adapt": {
        // Swap a 練習C dialogue's ① ② details into the dialogue.
        const q = `Here is a short Japanese textbook dialogue (Minna no Nihongo 練習C) between A and B:
${(b.lines || []).map(l => clip(l.s, 4) + "：" + clip(l.t, 200)).join("\n")}
Rewrite it using these replacement details (the book marks the swappable parts ① ② ③): ${clip(b.sub, 200)}
Keep everything else the same, adjust verb forms so it is natural. Also give a one-line English scene title for a "day in Japan" planner.
Reply with JSON only: {"title": "...", "lines": [{"s": "A", "t": "..."}, {"s": "B", "t": "..."}]}`;
        return res.json(parseJson(await ask(q, 900)));
      }
      case "remix": {
        // Role-play the lesson's 会話 set in her life in Singapore.
        const sys = `You are role-playing in Japanese with a learner called Hoàng Anh, who lives in Singapore with her family. ${lv}
Scene: a remix of Minna no Nihongo lesson ${clip(b.lesson, 4)}'s conversation "${clip(b.title, 120)}", moved into her life in Singapore (${clip(b.setting, 80) || "her flat, office or daughter's preschool"}).
Use and nudge her to use: ${clip(b.grammar, 500)}.
You play ${clip(b.partner, 30) || "a Japanese friend"}. Keep each turn to 1-2 short sentences, polite style unless the scene is casual. Never switch to English in "reply".
Reply with JSON only: {"reply": "your next line in Japanese", "english": "its English meaning", "tip": "if her last line had a mistake or could use the target grammar better, one short tip in ${lang}; else empty string"}`;
        const msgs = (b.messages || []).slice(-16).map(m => ({ role: m.role === "me" ? "user" : "assistant", content: clip(m.text, 400) }));
        if (!msgs.length || msgs[0].role !== "user") msgs.unshift({ role: "user", content: "（始めてください）" });
        return res.json(parseJson(await ask(msgs, 700, sys)));
      }
      case "tr": {
        const items = (Array.isArray(b.items) ? b.items : []).slice(0, 25).map(x => clip(x, 300));
        if (!items.length) return res.json({ t: [] });
        const q = `Translate each Japanese line into natural ${lang} (a learner's study aid: keep it faithful and short; for a lone word or fragment give its meaning). Reply with JSON only: {"t": [translations in the same order]}
${items.map((x, i) => i + 1 + '. ' + x).join('\n')}`;
        return res.json(parseJson(await ask(q, 2500)));
      }
      case "word": {
        const q = `Japanese word "${clip(b.word, 30)}" (dictionary form ${clip(b.lemma, 30)}, reading ${clip(b.reading, 40)}, Hán Việt ${clip(b.hv, 60)}).
Reply with JSON only: {"vi": "short Vietnamese meaning (a few words)", "en": "short English meaning", "note": "one short note in Vietnamese: how it relates to the Hán Việt word in Vietnamese (same / similar / different meaning) and a usage tip"}`;
        return res.json(parseJson(await ask(q, 400)));
      }
      case "summary": {
        const q = `Here is a spoken Japanese practice conversation between a learner (Hoàng Anh, N4→N3, native Vietnamese) and her tutor Hachi, with the tips she got:
${clip(b.transcript, 8000)}
Write a short review in ${lang}: 1) one line on how it went; 2) "Câu tự nhiên hơn" / more natural phrasing: up to 4 of her lines with a better Japanese version; 3) up to 3 grammar points or words to practise next, each with a Japanese example${b.lang === "vi" ? " (mention Hán Việt links where useful)" : ""}. Plain text with short headings, no markdown symbols. Reply with JSON only: {"summary": "..."}`;
        return res.json(parseJson(await ask(q, 1200)));
      }
      case "tip": {
        const q = `A Japanese learner (around N4-N3, native Vietnamese) said this out loud in a live conversation (speech-to-text, so ignore small transcription slips): "${clip(b.said, 300)}"
Recent conversation:
${clip(b.context, 1500)}
${b.grammar ? "Target grammar today: " + clip(b.grammar, 400) : ""}
If her line has a real mistake or there is a clearly more natural way to say it, give ONE short tip in ${lang}: the better Japanese, then a few words on why${b.lang === "vi" ? " (use a Hán Việt link if it helps)" : ""}. If it was fine, return an empty tip. Reply with JSON only: {"tip": "..."}`;
        return res.json(parseJson(await ask(q, 300)));
      }
      case "talk": {
        const topics = { lesson: `today's Minna no Nihongo lesson ${clip(b.lesson, 4)} (${clip(b.title, 120)}), steering her to use: ${clip(b.grammar, 400)}`, day: "her day today", family: "her family and weekend plans", work: "her work and life in Singapore" };
        const sys = `You are Hachi, a cheerful shiba-inu Japanese conversation partner for Hoàng Anh, a Vietnamese woman living in Singapore with her husband and young daughter, around N4 heading to N3. ${lv}
This is a spoken conversation: she speaks, speech recognition transcribes it (forgive small recognition errors), and your reply is read aloud. Talk about ${topics[b.topic] || topics.lesson}.
Keep each reply to 1-2 short natural sentences in polite Japanese, usually ending with a question so she keeps talking. Never use English or romaji in "reply". If she seems stuck, rephrase more simply.
Reply with JSON only: {"reply": "your spoken line", "tip": "if her last line had a mistake or a more natural way to say it, one short tip in ${lang}${b.lang === "vi" ? " (use Hán Việt links if helpful)" : ""}; else empty string"}`;
        const msgs = (b.messages || []).slice(-20).map(m => ({ role: m.role === "me" ? "user" : "assistant", content: clip(m.text, 400) }));
        if (!msgs.length || msgs[0].role !== "user") msgs.unshift({ role: "user", content: "（会話を始めてください）" });
        return res.json(parseJson(await ask(msgs, 500, sys)));
      }
      case "ask": {
        const sys = `You are Hachi, a cheerful shiba-inu Japanese tutor inside a festival-themed study app for Minna no Nihongo II (lessons 30-50). The learner, Hoàng Anh, is between N4 and N3. Explain in ${lang} (Japanese examples with readings in brackets). Be patient, concrete and brief: answer, one or two examples, and a related point she might not have asked about.${hint} Current lesson context: ${clip(b.context, 600)}`;
        const msgs = (b.messages || []).slice(-12).map(m => ({ role: m.role === "me" ? "user" : "assistant", content: clip(m.text, 1200) }));
        return res.json({ reply: await ask(msgs, 900, sys) });
      }
      case "snap": {
        // Photo of a handout or page → quick drops.
        const img = String(b.image || "");
        const m = img.match(/^data:(image\/[a-z]+);base64,(.+)$/);
        if (!m || img.length > 7_000_000) return res.status(400).json({ error: "Send one photo (under 5 MB)." });
        const content = [
          { type: "image", source: { type: "base64", media_type: m[1], data: m[2] } },
          { type: "text", text: `Turn this Japanese study material into 6 quick practice "drops" for an N4 learner. Mix the formats: "word" (a key word), "qa" (a question to answer in Japanese), "make" (make a sentence with a pattern on the page). Reply with JSON only: {"title": "short title", "drops": [{"type": "word"|"qa"|"make", "prompt": "what to show (Japanese)", "hint": "short hint in ${lang}", "answer": "model answer or reading+meaning", "why": "one short note in ${lang}"}]}` }
        ];
        return res.json(parseJson(await ask(content, 1800)));
      }
      default:
        return res.status(400).json({ error: "Unknown mode" });
    }
  } catch (e) {
    res.status(e.status && e.status < 600 ? e.status : 500).json({ error: e.message || "Failed" });
  }
}

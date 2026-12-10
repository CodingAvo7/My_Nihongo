// Shared helper: passcode check + Anthropic Messages API call.
const MODELS = ["claude-sonnet-5-5", "claude-opus-5-5"];

export function checkPass(req, res) {
  const want = process.env.APP_PASSCODE;
  if (!want) return true;
  const got = req.headers["x-passcode"] || "";
  if (got === want) return true;
  res.status(401).json({ error: "passcode" });
  return false;
}

// content: a user message's content, or an array of {role, content} turns. system: optional system prompt.
export async function ask(content, maxTokens, system) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw Object.assign(new Error("ANTHROPIC_API_KEY is not set on this Vercel project."), { status: 500 });
  const messages = Array.isArray(content) && content.length && content[0].role ? content : [{ role: "user", content }];
  let lastErr;
  for (const model of MODELS) {
    const body = { model, max_tokens: maxTokens, messages };
    if (system) body.system = system;
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return (j.content || []).filter(b => b.type === "text").map(b => b.text).join("");
    lastErr = Object.assign(new Error(j?.error?.message || "Anthropic API error " + r.status), { status: r.status });
    if (r.status !== 404 && r.status !== 400) break; // only fall back when the model name is the problem
  }
  throw lastErr;
}

export function parseJson(text) {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  if (s < 0 || e < s) throw new Error("No JSON in reply");
  return JSON.parse(text.slice(s, e + 1));
}

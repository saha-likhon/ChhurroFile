// Shared ephemeral relay backed by Upstash Redis (free tier, connected in Vercel Storage). Every serverless instance reads/writes the same Redis lists, so sender and receiver always meet. Messages expire after 1 hour.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
async function redis(command) { const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(command) }); const data = await r.json(); if (!r.ok || data.error) throw new Error(data.error || ("redis " + r.status)); return data.result; }
function validTopic(t) { return typeof t === "string" && t.length > 0 && t.length < 200 && /^[A-Za-z0-9/_-]+$/.test(t); }
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!URL_ || !TOKEN) return res.status(500).json({ error: "storage not configured" });
  try {
    if (req.method === "POST") { const { topic, payload } = req.body || {}; if (!validTopic(topic) || typeof payload !== "string" || payload.length > 200000) return res.status(400).json({ error: "bad message" }); const key = "relay:" + topic; const len = await redis(["RPUSH", key, payload]); await redis(["EXPIRE", key, "3600"]); return res.status(200).json({ ok: true, seq: len }); }
    if (req.method === "GET") { const topic = req.query.topic; const since = Math.max(0, parseInt(req.query.since || "0", 10) || 0); if (!validTopic(topic)) return res.status(400).json({ error: "bad topic" }); const messages = await redis(["LRANGE", "relay:" + topic, String(since), String(since + 99)]); return res.status(200).json({ messages: messages || [], next: since + (messages ? messages.length : 0) }); }
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) { return res.status(500).json({ error: String((e && e.message) || e) }); }
}

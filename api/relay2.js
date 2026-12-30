// Shared ephemeral relay backed by Upstash Redis. Sender and receiver meet
// on the same Redis lists; messages expire after 1 hour.
// Optimised: a POST carries a batch of messages, stored with ONE Redis
// pipeline request (RPUSH of all payloads + EXPIRE) instead of two
// sequential Redis calls per 32KB chunk. Reads return up to 8 messages
// (~2MB of file data) per poll.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
async function redis(command) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(command) });
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(data.error || "redis " + r.status);
  return data.result;
}
async function redisPipeline(commands) {
  const r = await fetch(URL_.replace(/\/$/, "") + "/pipeline", { method: "POST", headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(commands) });
  const data = await r.json();
  if (!r.ok || !Array.isArray(data) || data.some((d) => d && d.error)) throw new Error("redis pipeline failed");
  return data.map((d) => d.result);
}
function validTopic(t) { return typeof t === "string" && t.length > 0 && t.length < 200 && /^[A-Za-z0-9/_-]+$/.test(t); }
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!URL_ || !TOKEN) return res.status(500).json({ error: "storage not configured" });
  try {
    if (req.method === "POST") {
      const { topic, payload, payloads } = req.body || {};
      const list = Array.isArray(payloads) ? payloads : typeof payload === "string" ? [payload] : null;
      const total = list ? list.reduce((n, p) => n + (typeof p === "string" ? p.length : 0), 0) : 0;
      if (!validTopic(topic) || !list || list.length === 0 || list.length > 8 || list.some((p) => typeof p !== "string" || p.length > 900000) || total > 3200000)
        return res.status(400).json({ error: "bad message" });
      const key = "relay:" + topic;
      const [len] = await redisPipeline([["RPUSH", key, ...list], ["EXPIRE", key, "3600"]]);
      return res.status(200).json({ ok: true, seq: len });
    }
    if (req.method === "GET") {
      const topic = req.query.topic;
      const since = Math.max(0, parseInt(req.query.since || "0", 10) || 0);
      if (!validTopic(topic)) return res.status(400).json({ error: "bad topic" });
      const messages = await redis(["LRANGE", "relay:" + topic, String(since), String(since + 7)]);
      return res.status(200).json({ messages: messages || [], next: since + (messages ? messages.length : 0) });
    }
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    return res.status(502).json({ error: "relay unavailable" });
  }
}

// Ephemeral in-memory mailbox relay for live transfers.
// Messages are held only briefly in this function instance's memory
// so the sender tab can stream chunks to the receiver tab.
const store = globalThis.__chhurroRelay || (globalThis.__chhurroRelay = new Map());
const TTL = 10 * 60 * 1000;

function prune() {
  const now = Date.now();
  for (const [topic, box] of store) {
    box.messages = box.messages.filter((m) => now - m.at < TTL);
    if (!box.messages.length && now - box.updated > TTL) store.delete(topic);
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  prune();
  if (req.method === "POST") {
    const { topic, payload } = req.body || {};
    if (!topic || typeof payload !== "string" || payload.length > 200000) {
      return res.status(400).json({ error: "bad request" });
    }
    let box = store.get(topic);
    if (!box) { box = { seq: 0, messages: [], updated: Date.now() }; store.set(topic, box); }
    box.seq += 1;
    box.updated = Date.now();
    box.messages.push({ seq: box.seq, payload, at: Date.now() });
    if (box.messages.length > 500) box.messages.splice(0, box.messages.length - 500);
    return res.status(200).json({ ok: true, seq: box.seq });
  }
  if (req.method === "GET") {
    const topic = req.query.topic;
    const since = Number(req.query.since || 0);
    if (!topic) return res.status(400).json({ error: "topic required" });
    const box = store.get(topic);
    if (!box) return res.status(200).json({ messages: [], seq: 0 });
    return res.status(200).json({
      messages: box.messages.filter((m) => m.seq > since),
      seq: box.seq,
    });
  }
  return res.status(405).json({ error: "method not allowed" });
}

/* eslint-disable @typescript-eslint/no-explicit-any */
// Live transfer transport via /api/relay2, backed by shared Upstash Redis
// (free tier). Root cause of the stuck-at-0% bug: the old /api/relay kept
// channels in a per-process in-memory Map, so sender publishes and
// receiver polls landed on different Vercel instances and never met.
// WebRTC/PeerJS and public MQTT brokers were also tried and verified
// failing on restrictive networks (ICE/WSS never opened). This transport
// uses only same-origin HTTPS: ordered, queued publishes with retry, and
// cursor polling that never skips messages. Protocol unchanged: hello/
// meta, password, expiry, max 5 downloaders, sender tab must stay open.

export const CHUNK_SIZE = 32 * 1024;
export type ShareFileMeta = { name: string; path: string; size: number; type: string };
export function requestTopic(shareId: string): string { return "chhurrofile/" + shareId + "/req"; }
export function randomId(): string { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
function debugLog(message: string) { try { console.log("[chhurro]", message); if (!location.search.includes("debug")) return; let el = document.getElementById("chhurro-debug"); if (!el) { el = document.createElement("div"); el.id = "chhurro-debug"; el.setAttribute("style", "position:fixed;left:0;bottom:0;z-index:99999;background:#000;color:#0f0;font:12px monospace;padding:8px;max-width:95vw;white-space:pre-wrap"); document.body.appendChild(el); } el.textContent += message + " | "; } catch {} }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function connectRelay(): Promise<any> {
  const handlers: Array<(topic: string, payload: string) => void> = [];
  const cursors = new Map<string, number>();
  const timers: any[] = [];
  let closed = false;
  let chain: Promise<void> = Promise.resolve();
  async function poll(topic: string) {
    while (!closed) {
      try {
        const since = cursors.get(topic) || 0;
        const r = await fetch("/api/relay2?topic=" + encodeURIComponent(topic) + "&since=" + since, { cache: "no-store" });
        if (r.ok) {
          const data = await r.json();
          const messages: string[] = data.messages || [];
          if (messages.length) debugLog("recv " + messages.length + " on " + topic);
          cursors.set(topic, typeof data.next === "number" ? data.next : since + messages.length);
          for (const payload of messages) for (const h of handlers) { try { h(topic, payload); } catch {} }
          if (messages.length >= 100) continue;
        } else debugLog("poll " + r.status);
      } catch (e: any) { debugLog("poll error " + (e?.message || e)); }
      await sleep(300);
    }
  }
  return {
    subscribe(topic: string, _opts: any, cb?: () => void) {
      if (!cursors.has(topic)) { cursors.set(topic, 0); debugLog("subscribe " + topic); void poll(topic); }
      if (cb) cb();
    },
    publish(topic: string, payload: string) {
      if (closed) return;
      chain = chain.then(async () => {
        for (let attempt = 0; attempt < 8 && !closed; attempt++) {
          try {
            const r = await fetch("/api/relay2", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, payload }) });
            if (r.ok) return;
            debugLog("publish " + r.status);
          } catch (e: any) { debugLog("publish error " + (e?.message || e)); }
          await sleep(400 * (attempt + 1));
        }
      });
    },
    on(event: string, handler: any) { if (event === "message") handlers.push(handler); },
    end() { closed = true; for (const t of timers) clearTimeout(t); },
  };
}
export function bytesToBase64(bytes: Uint8Array): string { let binary = ""; const step = 8192; for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode(...bytes.subarray(i, i + step)); return btoa(binary); }
export function base64ToBytes(base64: string): Uint8Array { const binary = atob(base64); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i); return bytes; }

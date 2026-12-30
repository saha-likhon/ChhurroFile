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

export const CHUNK_SIZE = 256 * 1024;
export type ShareFileMeta = { name: string; path: string; size: number; type: string };
export function requestTopic(shareId: string): string { return "chhurrofile/" + shareId + "/req"; }
export function randomId(): string { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
function debugLog(message: string) { try { console.log("[chhurro]", message); if (!location.search.includes("debug")) return; let el = document.getElementById("chhurro-debug"); if (!el) { el = document.createElement("div"); el.id = "chhurro-debug"; el.setAttribute("style", "position:fixed;left:0;bottom:0;z-index:99999;background:#000;color:#0f0;font:12px monospace;padding:8px;max-width:95vw;white-space:pre-wrap"); document.body.appendChild(el); } el.textContent += message + " | "; } catch {} }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Optimised transport (same protocol/messages): 256KB chunks instead of
// 32KB, publishes batched into ~1.4MB POSTs with up to 4 in parallel
// (sequence numbers let the receiver reorder batches and drop retry
// duplicates), and polling with no delay while data flows instead of a
// fixed 300ms sleep after every poll. Before: one sequential POST per
// 32KB chunk, each costing a full round trip (~0.5s measured).
const BATCH_MAX_CHARS = 1_400_000;
const BATCH_MAX_MESSAGES = 8;
const MAX_PARALLEL_POSTS = 4;
const MAX_PENDING_CHARS = 12_000_000;
export async function connectRelay(): Promise<any> {
  let handler: ((topic: string, payload: string) => void) | null = null;
  let closed = false;
  type Out = { seq: number; queue: string[]; queueChars: number; pendingChars: number; inFlight: number; timer: any; waiters: Array<() => void> };
  const outs = new Map<string, Out>();
  const outFor = (topic: string): Out => {
    let o = outs.get(topic);
    if (!o) { o = { seq: 0, queue: [], queueChars: 0, pendingChars: 0, inFlight: 0, timer: null, waiters: [] }; outs.set(topic, o); }
    return o;
  };
  const notify = (o: Out) => o.waiters.splice(0).forEach((fn) => fn());
  async function postBatch(topic: string, payloads: string[]) {
    for (let attempt = 0; attempt < 30 && !closed; attempt++) {
      try {
        const r = await fetch("/api/relay2", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, payloads }), keepalive: payloads.join("").length < 60_000 });
        if (r.ok) return;
      } catch { /* retry below */ }
      await sleep(Math.min(2000, 250 * (attempt + 1)));
    }
  }
  function pump(topic: string, o: Out) {
    while (o.inFlight < MAX_PARALLEL_POSTS && o.queue.length > 0) {
      const batch: string[] = []; let chars = 0;
      while (o.queue.length > 0 && batch.length < BATCH_MAX_MESSAGES && (batch.length === 0 || chars + o.queue[0].length <= BATCH_MAX_CHARS)) {
        const item = o.queue.shift()!; batch.push(item); chars += item.length; o.queueChars -= item.length;
      }
      o.inFlight++;
      void postBatch(topic, batch).finally(() => { o.inFlight--; o.pendingChars -= chars; pump(topic, o); notify(o); });
    }
  }
  const client: any = {
    on(_event: string, fn: any) { handler = fn; },
    async publish(topic: string, payload: string) {
      const o = outFor(topic);
      let msg: any;
      try { msg = JSON.parse(payload); } catch { msg = { __raw: payload }; }
      msg.seq = o.seq++;
      const item = JSON.stringify(msg);
      o.queue.push(item); o.queueChars += item.length; o.pendingChars += item.length;
      if (o.queueChars >= BATCH_MAX_CHARS || o.queue.length >= BATCH_MAX_MESSAGES) {
        if (o.timer) { clearTimeout(o.timer); o.timer = null; }
        pump(topic, o);
      } else if (!o.timer) {
        o.timer = setTimeout(() => { o.timer = null; pump(topic, o); }, 15);
      }
      while (o.pendingChars > MAX_PENDING_CHARS && !closed) await new Promise<void>((r) => o.waiters.push(r));
    },
    subscribe(topic: string, _opts: any, cb?: (err: any) => void) {
      void (async () => {
        let since = 0; let expectedSeq = 0; let emptyStreak = 0;
        const buffered = new Map<number, string>();
        let first = true;
        while (!closed) {
          let messages: string[] = [];
          try {
            const r = await fetch(`/api/relay2?topic=${encodeURIComponent(topic)}&since=${since}`, { cache: "no-store" });
            if (r.ok) { const d = await r.json(); messages = d.messages || []; since = d.next ?? since + messages.length; }
          } catch { await sleep(400); continue; }
          if (first) { first = false; cb?.(null); }
          if (messages.length === 0) { emptyStreak++; await sleep(Math.min(400, 40 * 2 ** Math.min(emptyStreak - 1, 4))); continue; }
          emptyStreak = 0;
          for (const raw of messages) {
            let seq: number | null = null;
            try { const m = JSON.parse(raw); if (typeof m.seq === "number") seq = m.seq; } catch { /* raw */ }
            if (seq === null) handler?.(topic, raw);
            else if (seq >= expectedSeq && !buffered.has(seq)) buffered.set(seq, raw);
          }
          while (buffered.has(expectedSeq)) { const raw = buffered.get(expectedSeq)!; buffered.delete(expectedSeq); expectedSeq++; handler?.(topic, raw); }
        }
      })();
    },
    end() { closed = true; },
  };
  return client;
}
export function bytesToBase64(bytes: Uint8Array): string { let binary = ""; const step = 8192; for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode(...bytes.subarray(i, i + step)); return btoa(binary); }
export function base64ToBytes(base64: string): Uint8Array { const binary = atob(base64); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i); return bytes; }

// --- Direct WebRTC transport (relay is only signalling + fallback) ---
// The Redis relay tops out around 0.5-1.1 MB/s measured, so large files
// must travel peer-to-peer as binary data-channel messages: no base64,
// no Redis storage, speed limited by the two connections instead.
export const RTC_CHUNK_SIZE = 128 * 1024;
export function createPeerConnection(onIce: (candidate: RTCIceCandidateInit) => void): RTCPeerConnection {
  const pc = new RTCPeerConnection({ iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }] });
  pc.onicecandidate = (e) => { if (e.candidate) onIce(e.candidate.toJSON()); };
  return pc;
}
export function waitChannelOpen(channel: RTCDataChannel, timeoutMs = 10000): Promise<void> {
  return new Promise((resolve, reject) => {
    if (channel.readyState === "open") return resolve();
    const timer = setTimeout(() => reject(new Error("rtc timeout")), timeoutMs);
    channel.onopen = () => { clearTimeout(timer); resolve(); };
    channel.onerror = () => { clearTimeout(timer); reject(new Error("rtc error")); };
  });
}
export async function sendChannel(channel: RTCDataChannel, data: ArrayBuffer): Promise<void> {
  if (channel.readyState !== "open") throw new Error("rtc closed");
  channel.bufferedAmountLowThreshold = 4 * 1024 * 1024;
  while (channel.bufferedAmount > 16 * 1024 * 1024) {
    await new Promise<void>((resolve) => { channel.onbufferedamountlow = () => resolve(); setTimeout(resolve, 250); });
    if (channel.readyState !== "open") throw new Error("rtc closed");
  }
  channel.send(data);
}

// Streaming receiver sink: writes chunks to OPFS (disk) as they arrive so
// a multi-GB file never sits in RAM; falls back to in-memory parts where
// OPFS is unavailable.
export class StreamSink {
  private parts: BlobPart[] = [];
  private writer: any = null;
  private handle: any = null;
  private chain: Promise<void> = Promise.resolve();
  bytes = 0;
  private ready: Promise<void>;
  constructor(private name: string) { this.ready = this.init(); }
  async init(): Promise<void> {
    try {
      const root: any = await (navigator as any).storage.getDirectory();
      const safe = 'chhurro-' + Date.now() + '-' + this.name.replace(/[^A-Za-z0-9._-]/g, '_').slice(-80);
      this.handle = await root.getFileHandle(safe, { create: true });
      this.writer = await this.handle.createWritable();
    } catch { this.writer = null; this.handle = null; }
  }
  write(data: Uint8Array): void {
    this.bytes += data.byteLength;
    const copy = data.slice();
    this.chain = this.chain.then(async () => { await this.ready; if (this.writer) await this.writer.write(copy); else this.parts.push(copy); });
  }
  async finish(mime: string): Promise<Blob> {
    await this.ready; await this.chain;
    if (this.writer && this.handle) {
      await this.writer.close();
      const file: File = await this.handle.getFile();
      return file.type === mime ? file : new Blob([file], { type: mime });
    }
    return new Blob(this.parts, { type: mime });
  }
}

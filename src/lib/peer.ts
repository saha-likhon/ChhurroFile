/* eslint-disable @typescript-eslint/no-explicit-any */
// Live transfer transport over a real WebRTC data channel (PeerJS cloud
// signalling only; file bytes travel peer-to-peer, DTLS-encrypted).
//
// This replaces the old /api/relay polling transport. That relay kept
// channels in a per-process in-memory Map on Vercel, so the sender's
// publishes and the receiver's polls routinely landed on different
// serverless instances and never met: downloads sat at 0% (or stalled
// part-way when an instance was recycled). There is no shared server
// state in this transport at all, so that failure mode cannot recur.
//
// The public surface (connectRelay/subscribe/publish/on/end and the
// topic strings) is unchanged, so the sender and receiver protocol
// (hello/meta, password check, expiry, download limit, chunks) is
// exactly as before. Role is inferred from the topic: subscribing to
// ".../req" makes this tab the sender (it registers a deterministic
// peer id derived from the share id); publishing to ".../req" or
// subscribing to a reply topic makes it a receiver, which connects
// directly to that peer id. The sender tab must stay open.

export const CHUNK_SIZE = 32 * 1024;

export type ShareFileMeta = { name: string; path: string; size: number; type: string };

export function requestTopic(shareId: string): string {
  return "chhurrofile/" + shareId + "/req";
}

export function randomId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

const PEERJS_SOURCES = [
  "https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js",
  "https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js",
];

const ICE_CONFIG = { iceServers: [ { urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:openrelay.metered.ca:443' }, { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' }, { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' }, { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }, { urls: 'turn:0.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' } ] }; let peerCtorPromise: Promise<any> | null = null;

let peerCtorPromise: Promise<any> | null = null; function loadPeerCtor(): Promise<any> {
  const w = window as any;
  if (w.Peer) return Promise.resolve(w.Peer);
  if (!peerCtorPromise) {
    peerCtorPromise = (async () => {
      let lastError: any = null;
      for (const src of PEERJS_SOURCES) {
        try {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = src;
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Failed to load " + src));
            document.head.appendChild(script);
          });
          if (w.Peer) return w.Peer;
        } catch (e) {
          lastError = e;
        }
      }
      peerCtorPromise = null;
      throw lastError || new Error("PeerJS unavailable");
    })();
  }
  return peerCtorPromise;
}

function peerIdForShare(shareId: string): string {
  return "chhurrofile-" + shareId.replace(/[^A-Za-z0-9_-]/g, "-");
}

function shareIdFromTopic(topic: string): string {
  return topic.split("/")[1] || "";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type Envelope = { topic: string; payload: string };function debugLog(message: string) { try { console.log('[chhurro]', message); if (!location.search.includes('debug')) return; let el = document.getElementById('chhurro-debug'); if (!el) { el = document.createElement('div'); el.id = 'chhurro-debug'; el.setAttribute('style', 'position:fixed;left:0;bottom:0;z-index:99999;background:#000;color:#0f0;font:12px monospace;padding:8px;max-width:90vw;white-space:pre-wrap'); document.body.appendChild(el); } el.textContent += message + ' | ';  } catch {} } type Envelope = { topic: string; payload: string };

export async function connectRelay(): Promise<any> {
  const handlers: Array<(topic: string, payload: string) => void> = [];
  let closed = false;
  let role: "sender" | "receiver" | null = null;
  let shareId = "";
  let peer: any = null;
  let creatingPeer = false;
  let connecting = false;
  const timers = new Set<any>();
  const connections = new Set<any>();
  const queues = new Map<any, { items: Envelope[]; pumping: boolean }>();
  const replyRoutes = new Map<string, any>();
  let pending: Envelope[] = [];
  let lastDownload: Envelope | null = null;
  let downloadSettled = true;

  function later(fn: () => void, ms: number) {
    const t = setTimeout(() => {
      timers.delete(t);
      if (!closed) fn();
    }, ms);
    timers.add(t);
  }

  function dispatch(topic: string, payload: string) {
    for (const h of handlers) {
      try {
        h(topic, payload);
      } catch {}
    }
  }

  function enqueue(conn: any, env: Envelope) {
    let q = queues.get(conn);
    if (!q) {
      q = { items: [], pumping: false };
      queues.set(conn, q);
    }
    q.items.push(env);
    void pump(conn, q);
  }

  async function pump(conn: any, q: { items: Envelope[]; pumping: boolean }) {
    if (q.pumping) return;
    q.pumping = true;
    try {
      while (!closed && q.items.length > 0) {
        if (!conn.open) break;
        const buffered = conn.dataChannel?.bufferedAmount ?? 0;
        if (buffered > 1024 * 1024) {
          await sleep(15);
          continue;
        }
        const env = q.items.shift() as Envelope;
        try {
          conn.send(env);
        } catch {
          q.items.unshift(env);
          break;
        }
      }
    } finally {
      q.pumping = false;
    }
    // Receiver messages that could not go out stay queued for the next
    // connection instead of being silently dropped (the old relay lost
    // them, which is what left downloads stuck at 0%).
    if (role === "receiver" && q.items.length > 0 && !conn.open) {
      pending = q.items.concat(pending);
      q.items = [];
    }
  }

  function flushPending(conn: any) {
    const items = pending;
    pending = [];
    for (const env of items) enqueue(conn, env);
    if (role === "receiver" && lastDownload && !downloadSettled) {
      const alreadyQueued = items.some(
        (e) => e.topic === lastDownload?.topic && e.payload === lastDownload?.payload,
      );
      if (!alreadyQueued) enqueue(conn, lastDownload);
    }
  }

  function setupConnection(conn: any) {
    connections.add(conn);
    conn.on("open", () => { debugLog(role + ' conn open'); flushPending(conn); });
    conn.on("data", (raw: any) => {
      let env: any = raw;
      if (typeof raw === "string") {
        try {
          env = JSON.parse(raw);
        } catch {
          return;
        }
      }
      if (!env || typeof env.topic !== "string" || typeof env.payload !== "string") return;
      try {
        const data = JSON.parse(env.payload);
        if (data && typeof data.replyTopic === "string") {
          replyRoutes.set(data.replyTopic, conn);
        }
        if (
          role === "receiver" &&
          (data?.type === "done" || data?.type === "error" || data?.type === "auth-failed")
        ) {
          downloadSettled = true;
        }
      } catch {}
      dispatch(env.topic, env.payload);
    });
    const onGone = () => {
      connections.delete(conn);
      for (const [topic, routed] of replyRoutes) {
        if (routed === conn) replyRoutes.delete(topic);
      }
      // A dropped receiver connection mid-download reconnects and
      // re-sends the download request; the sender re-streams from the
      // start and only counts a download once it has sent "done".
      if (role === "receiver" && !closed && lastDownload && !downloadSettled) {
        later(() => void connectToSender(), 1500);
      }
    };
    conn.on("close", onGone);
    conn.on("error", onGone);
  }

  async function ensurePeer() {
    if (closed || peer || creatingPeer || !role || !shareId) return;
    creatingPeer = true;
    try {
      const PeerCtor = await loadPeerCtor();
      if (closed || peer) return;
      const created =
        role === "sender"
          ? new PeerCtor(peerIdForShare(shareId), { debug: 0, config: ICE_CONFIG })
          : new PeerCtor({ debug: 0, config: ICE_CONFIG });
      peer = created;
      created.on("open", (id: any) => { debugLog(role + ' peer open ' + id);
        if (role === "receiver") void connectToSender();
      });
      if (role === "sender") {
        created.on("connection", (conn: any) => { debugLog('sender incoming connection'); setupConnection(conn); });
      }
      created.on("disconnected", () => {
        if (!closed && !created.destroyed) {
          try {
            created.reconnect();
          } catch {}
        }
      });
      created.on("error", (err: any) => {
        const type = err?.type || ""; debugLog(role + ' peer error ' + type + ' ' + (err?.message || ''));
        if (closed) return;
        if (type === "peer-unavailable") {
          // Receiver: sender tab not (yet) registered. Keep retrying;
          // the queued hello/download goes out once it connects.
          connecting = false;
          later(() => void connectToSender(), 2000);
          return;
        }
        if (type === "unavailable-id" || type === "network" || type === "server-error" || type === "socket-error" || type === "socket-closed") {
          // Sender id may still be held briefly by a just-closed tab or
          // a remounted component; re-register until it is ours.
          if (peer === created) peer = null;
          try {
            created.destroy();
          } catch {}
          later(() => void ensurePeer(), 2000);
        }
      });
    } catch {
      later(() => void ensurePeer(), 3000);
    } finally {
      creatingPeer = false;
    }
  }

  async function connectToSender() {
    if (closed || role !== "receiver") return;
    if (!peer) {
      await ensurePeer();
      return;
    }
    if (peer && !peer.open && !peer.disconnected) { later(() => void connectToSender(), 500); return; } if (connecting) return; if (connecting) return; debugLog('receiver connecting to ' + peerIdForShare(shareId));
    for (const conn of connections) {
      if (conn.open) {
        flushPending(conn);
        return;
      }
    }
    if (peer.disconnected && !peer.destroyed) {
      try {
        peer.reconnect();
      } catch {}
      later(() => void connectToSender(), 1500);
      return;
    }
    connecting = true;
    try {
      const conn = peer.connect(peerIdForShare(shareId), { reliable: true });
      setupConnection(conn);
      conn.on("open", () => {
        connecting = false;
      });
      conn.on("close", () => {
        connecting = false;
      });
      conn.on("error", () => {
        connecting = false;
      });
      // If the sender never answers, allow a fresh attempt.
      later(() => {
        if (!conn.open) {
          connecting = false;
          try {
            conn.close();
          } catch {}
          if (pending.length > 0 || (lastDownload && !downloadSettled)) {
            void connectToSender();
          }
        }
      }, 10000);
    } catch {
      connecting = false;
      later(() => void connectToSender(), 2000);
    }
  }

  function noteRole(topic: string, kind: "subscribe" | "publish") {
    const isRequest = topic.endsWith("/req");
    const inferred: "sender" | "receiver" =
      kind === "subscribe" ? (isRequest ? "sender" : "receiver") : isRequest ? "receiver" : "sender";
    if (!role) {
      role = inferred;
      shareId = shareIdFromTopic(topic); debugLog(role + ' for share ' + shareId);
      void ensurePeer();
    }
  }

  const client = {
    subscribe(topic: string, _opts: any, cb?: () => void) {
      noteRole(topic, "subscribe");
      if (cb) cb();
    },
    publish(topic: string, payload: string) {
      if (closed) return;
      noteRole(topic, "publish");
      const env: Envelope = { topic, payload };
      if (role === "receiver") {
        try {
          if (JSON.parse(payload)?.type === "download") {
            lastDownload = env;
            downloadSettled = false;
          }
        } catch {}
        let openConn: any = null;
        for (const conn of connections) if (conn.open) openConn = conn;
        if (openConn) {
          enqueue(openConn, env);
        } else {
          if (!pending.some((e) => e.topic === env.topic && e.payload === env.payload)) {
            pending.push(env);
          }
          void connectToSender();
        }
        return;
      }
      // Sender: route replies/chunks only to the receiver that asked
      // for them (its reply topic), never broadcast file data.
      const routed = replyRoutes.get(topic);
      if (routed && connections.has(routed)) {
        enqueue(routed, env);
        return;
      }
      for (const conn of connections) {
        if (conn.open) enqueue(conn, env);
      }
    },
    on(event: string, handler: any) {
      if (event === "message") handlers.push(handler);
    },
    end() {
      closed = true;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      for (const conn of connections) {
        try {
          conn.close();
        } catch {}
      }
      connections.clear();
      if (peer) {
        try {
          peer.destroy();
        } catch {}
        peer = null;
      }
    },
  };
  return client;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const step = 8192;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
// Live transfer transport. The sender tab must stay open: it streams file
// chunks to the receiver through this site's ephemeral relay API
// (/api/relay), using a topic unique to the share link. Messages are held
// only briefly in memory and are never written to storage.

export const CHUNK_SIZE = 32 * 1024;

export type ShareFileMeta = { name: string; path: string; size: number; type: string };

export function requestTopic(shareId: string): string {
  return "chhurrofile/" + shareId + "/req";
}

export function randomId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export async function connectRelay(): Promise<any> {
  const handlers: Array<(topic: string, payload: string) => void> = [];
  const subscriptions = new Map<string, number>();
  let closed = false;
  let timer: any = null;

  async function poll() {
    if (closed) return;
    for (const [topic, since] of subscriptions) {
      try {
        const res = await fetch("/api/relay?topic=" + encodeURIComponent(topic) + "&since=" + since, { cache: "no-store" });
        if (!res.ok) continue;
        const data = await res.json();
        for (const m of data.messages || []) {
          subscriptions.set(topic, Math.max(subscriptions.get(topic) || 0, m.seq));
          handlers.forEach((h) => h(topic, m.payload));
        }
        if (typeof data.seq === "number") {
          subscriptions.set(topic, Math.max(subscriptions.get(topic) || 0, data.seq));
        }
      } catch {}
    }
    timer = setTimeout(poll, 600);
  }

  const client = {
    subscribe(topic: string, _opts: any, cb?: () => void) {
      if (!subscriptions.has(topic)) subscriptions.set(topic, 0);
      if (cb) cb();
    },
    publish(topic: string, payload: string) {
      fetch("/api/relay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, payload }),
      }).catch(() => {});
    },
    on(event: string, handler: any) {
      if (event === "message") handlers.push(handler);
    },
    end() {
      closed = true;
      if (timer) clearTimeout(timer);
    },
  };
  poll();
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

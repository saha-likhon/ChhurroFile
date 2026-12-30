/* eslint-disable @typescript-eslint/no-explicit-any */
// Live transfer transport over MQTT-over-secure-WebSocket (shared public
// broker, standard TLS port). This replaces two broken transports:
// 1) /api/relay kept channels in a per-process in-memory Map on Vercel, so
//    sender publishes and receiver polls landed on different serverless
//    instances and downloads stuck at 0% / part-way.
// 2) WebRTC/PeerJS signalling connected but ICE data channels never opened
//    on restrictive networks, even with TURN, leaving receivers stuck
//    "connecting".
// MQTT WSS is a shared, stateful rendezvous both tabs actually meet on,
// with QoS 1 delivery and queued, ordered publishes. The protocol on top
// (hello/meta, password, expiry, max 5 downloaders, chunks, sender tab
// must stay open) is unchanged; only this file's internals changed.

export const CHUNK_SIZE = 16 * 1024;
export type ShareFileMeta = { name: string; path: string; size: number; type: string };
export function requestTopic(shareId: string): string { return "chhurrofile/" + shareId + "/req"; }
export function randomId(): string { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }

const BROKERS = ["wss://mqtt.eclipseprojects.io:443/mqtt", "wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt", "wss://test.mosquitto.org:8081/mqtt"];
const MQTT_SOURCES = ["https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js", "https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js"];
let mqttPromise: Promise<any> | null = null;
function loadMqtt(): Promise<any> {
  const w = window as any;
  if (w.mqtt) return Promise.resolve(w.mqtt);
  if (!mqttPromise) mqttPromise = (async () => {
    for (const src of MQTT_SOURCES) {
      try {
        await new Promise<void>((resolve, reject) => { const s = document.createElement("script"); s.src = src; s.async = true; s.onload = () => resolve(); s.onerror = () => reject(new Error(src)); document.head.appendChild(s); });
        if (w.mqtt) return w.mqtt;
      } catch {}
    }
    mqttPromise = null; throw new Error("mqtt unavailable");
  })();
  return mqttPromise;
}
function debugLog(message: string) { try { console.log("[chhurro]", message); if (!location.search.includes("debug")) return; let el = document.getElementById("chhurro-debug"); if (!el) { el = document.createElement("div"); el.id = "chhurro-debug"; el.setAttribute("style", "position:fixed;left:0;bottom:0;z-index:99999;background:#000;color:#0f0;font:12px monospace;padding:8px;max-width:95vw;white-space:pre-wrap"); document.body.appendChild(el); } el.textContent += message + " | "; } catch {} }

export async function connectRelay(): Promise<any> {
  const handlers: Array<(topic: string, payload: string) => void> = [];
  const subscriptions = new Set<string>();
  const queue: Array<{ topic: string; payload: string }> = [];
  let client: any = null;
  let connected = false;
  let closed = false;
  let brokerIndex = 0;
  let publishChain: Promise<void> = Promise.resolve();

  function flushQueue() {
    if (!connected || !client) return;
    const items = queue.splice(0, queue.length);
    for (const item of items) publishNow(item.topic, item.payload);
  }
  function publishNow(topic: string, payload: string) {
    publishChain = publishChain.then(() => new Promise<void>((resolve) => {
      if (closed || !client || !connected) { queue.unshift({ topic, payload }); resolve(); return; }
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      try { client.publish(topic, payload, { qos: 1, retain: false }, () => finish()); } catch { queue.unshift({ topic, payload }); finish(); }
      setTimeout(finish, 10000);
    }));
  }
  async function start() {
    try {
      const mqtt = await loadMqtt();
      if (closed) return;
      const url = BROKERS[brokerIndex % BROKERS.length];
      debugLog("mqtt connecting " + url);
      client = mqtt.connect(url, { clientId: "chhurro-" + randomId(), clean: true, connectTimeout: 10000, reconnectPeriod: 0, keepalive: 30 });
      client.on("connect", () => {
        connected = true;
        debugLog("mqtt connected");
        for (const topic of subscriptions) client.subscribe(topic, { qos: 1 });
        flushQueue();
      });
      client.on("message", (topic: string, payload: any) => {
        const text = payload.toString();
        for (const h of handlers) { try { h(topic, text); } catch {} }
      });
      client.on("close", () => { const was = connected; connected = false; debugLog("mqtt closed"); if (!closed) { if (!was) brokerIndex += 1; try { client.end(true); } catch {} setTimeout(() => { if (!closed) void start(); }, 1500); } });
      client.on("offline", () => { connected = false; debugLog("mqtt offline"); });
      client.on("error", (err: any) => {
        debugLog("mqtt error " + (err?.message || err));
        if (!connected && !closed) {
          try { client.end(true); } catch {}
          brokerIndex += 1;
          setTimeout(() => { if (!closed) void start(); }, 1000);
        }
      });
    } catch (e: any) {
      debugLog("mqtt load failed " + (e?.message || e));
      setTimeout(() => { if (!closed) void start(); }, 3000);
    }
  }
  void start();
  return {
    subscribe(topic: string, _opts: any, cb?: () => void) {
      subscriptions.add(topic);
      debugLog("subscribe " + topic);
      if (connected && client) client.subscribe(topic, { qos: 1 }, () => { if (cb) cb(); });
      else if (cb) cb();
    },
    publish(topic: string, payload: string) {
      if (closed) return;
      if (!connected) { if (!queue.some((q) => q.topic === topic && q.payload === payload)) queue.push({ topic, payload }); return; }
      publishNow(topic, payload);
    },
    on(event: string, handler: any) { if (event === "message") handlers.push(handler); },
    end() { closed = true; connected = false; if (client) { try { client.end(true); } catch {} client = null; } },
  };
}

export function bytesToBase64(bytes: Uint8Array): string { let binary = ""; const step = 8192; for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode(...bytes.subarray(i, i + step)); return btoa(binary); }
export function base64ToBytes(base64: string): Uint8Array { const binary = atob(base64); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i); return bytes; }

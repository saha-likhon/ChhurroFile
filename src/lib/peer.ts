/* eslint-disable @typescript-eslint/no-explicit-any */
// Live transfer transport. The sender tab must stay open: it streams file
// chunks to the receiver over a secure WebSocket relay topic that is unique
// to the share link. Nothing is stored; chunks exist only in flight.

export const CHUNK_SIZE = 32 * 1024;

export type ShareFileMeta = { name: string; path: string; size: number; type: string };

export function requestTopic(shareId: string): string {
  return "chhurrofile/" + shareId + "/req";
}

export function randomId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

let mqttPromise: Promise<any> | null = null;

export function loadMqtt(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("browser only"));
  const w = window as any;
  if (w.mqtt) return Promise.resolve(w.mqtt);
  if (!mqttPromise) {
    mqttPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js";
      script.async = true;
      script.onload = () => (w.mqtt ? resolve(w.mqtt) : reject(new Error("relay failed to load")));
      script.onerror = () => reject(new Error("relay failed to load"));
      document.head.appendChild(script);
    });
  }
  return mqttPromise;
}

export async function connectRelay(): Promise<any> {
  const mqtt = await loadMqtt();
  const urls = ["wss://mqtt.eclipseprojects.io:443/mqtt", "wss://broker.hivemq.com:8884/mqtt", "wss://broker.emqx.io:8084/mqtt"];
  let lastError: any = null;
  for (const url of urls) {
    try {
      const client = mqtt.connect(url, {
        clientId: "chhurrofile-" + randomId(),
        clean: true,
        connectTimeout: 8000,
        reconnectPeriod: 2000,
      });
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("relay timeout")), 9000);
        client.once("connect", () => { clearTimeout(timer); resolve(); });
        client.once("error", (e: any) => { clearTimeout(timer); reject(e); });
      });
      return client;
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError || new Error("relay unavailable");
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

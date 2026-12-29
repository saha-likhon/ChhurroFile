/* eslint-disable @typescript-eslint/no-explicit-any */
// Real peer-to-peer transport. Signalling uses the public PeerJS broker;
// file bytes travel directly between the two browsers over WebRTC and are
// never stored on a server. The sender tab must stay open while sharing.

export const CHUNK_SIZE = 64 * 1024;

export function peerIdFor(shareId: string): string {
  return "chhurrofile-" + shareId;
}

let peerCtorPromise: Promise<any> | null = null;

export function loadPeerCtor(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("browser only"));
  const w = window as any;
  if (w.Peer) return Promise.resolve(w.Peer);
  if (!peerCtorPromise) {
    peerCtorPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js";
      script.async = true;
      script.onload = () => (w.Peer ? resolve(w.Peer) : reject(new Error("PeerJS failed to load")));
      script.onerror = () => reject(new Error("PeerJS failed to load"));
      document.head.appendChild(script);
    });
  }
  return peerCtorPromise;
}

export type ShareFileMeta = { name: string; path: string; size: number; type: string };

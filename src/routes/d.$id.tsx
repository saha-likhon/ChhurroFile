/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Download, ExternalLink, FileDown, Lock, Save, Unplug } from "lucide-react";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteNav } from "@/components/landing/SiteNav";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/transfer/ProgressBar";
import { formatBytes } from "@/lib/format";
import { base64ToBytes, createPeerConnection, StreamSink, connectRelay, randomId, requestTopic, type ShareFileMeta } from "@/lib/peer";

export const Route = createFileRoute("/d/$id")({
  head: () => ({
    meta: [
      { title: "Download files — ChhurroFile" },
      { name: "description", content: "Someone shared files with you using ChhurroFile." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Files shared with ChhurroFile" },
      { property: "og:description", content: "Open this link to download files sent live from the sender's browser." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DownloadPage,
});

type Phase = "connecting" | "ready" | "downloading" | "done" | "offline";
type Saved = { name: string; url: string; size: number };

/**
 * Save one blob file. Mobile browsers often ignore/block a download that is
 * triggered from a network callback (no user tap), and they drop several
 * downloads fired in the same tick — which is why the page used to say
 * "Download complete" while nothing was actually saved. So: space saves
 * out, keep the anchor in the DOM briefly after the click, never revoke the
 * blob URL (the visible Save button reuses it), and always leave a real
 * tappable Save link for every file.
 */
function triggerSave(url: string, name: string, delayMs: number) {
  window.setTimeout(() => {
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    requestAnimationFrame(() => {
      a.click();
      window.setTimeout(() => a.remove(), 2000);
    });
  }, delayMs);
}

function DownloadPage() {
  const { id } = Route.useParams();
  const [phase, setPhase] = useState<Phase>("connecting");
  const [attempt, setAttempt] = useState(0);
  const [files, setFiles] = useState<ShareFileMeta[]>([]);
  const [totalSize, setTotalSize] = useState(0);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [received, setReceived] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [saveStarted, setSaveStarted] = useState<Record<string, boolean>>({});
  const clientRef = useRef<any>(null);
  const replyTopicRef = useRef("");
  const pcRef = useRef<any>(null);
  const handleMsgRef = useRef<any>(null);
  const startedAtRef = useRef(0);
  const lastActivityRef = useRef(0);
  const resetSignalRef = useRef(0);
  const autoSaveCountRef = useRef(0); const savedRef = useRef<Saved[]>([]);
  const pendingPasswordRef = useRef<string | null>(null);
  const autoStartedRef = useRef(false);

  // Password handed over from the /receive form (sessionStorage, never URL).
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(`chhurrofile:receive:${id}`);
      if (stored !== null) {
        sessionStorage.removeItem(`chhurrofile:receive:${id}`);
        pendingPasswordRef.current = stored;
        setPassword(stored);
      }
    } catch {
      // Storage unavailable — the password field below still works.
    }
  }, [id]);

  useEffect(() => {
    let client: any = null;
    let cancelled = false;
    let gotMeta = false;
    let current: { meta: any; sink: StreamSink } | null = null;
    let receivedBytes = 0;
    let seenResetSignal = resetSignalRef.current;
    const startedPaths = new Set<string>();
    let metaFiles: ShareFileMeta[] = [];
    const replyTopic = "chhurrofile/" + id + "/res/" + randomId();
    replyTopicRef.current = replyTopic;
    setPhase("connecting");
    setMessage("");
    savedRef.current = []; setSaved([]);
    setSaveStarted({});
    autoSaveCountRef.current = 0;
    setReceived(0);
    (async () => {
      try {
        client = await connectRelay();
      } catch {
        if (!cancelled) setPhase("offline");
        return;
      }
      if (cancelled) {
        client.end(true);
        return;
      }
      clientRef.current = client;
      const handleMsg = async (msg: any, binary?: Uint8Array) => {
        if (cancelled) return;
        lastActivityRef.current = Date.now();
        if (msg.type === "rtc-offer") { const pc = pcRef.current; if (pc && msg.sdp) { try { await pc.setRemoteDescription(msg.sdp); const answer = await pc.createAnswer(); await pc.setLocalDescription(answer); client.publish(requestTopic, JSON.stringify({ type: "rtc-answer", replyTopic: replyTopicRef.current, sdp: pc.localDescription }), { qos: 1 }); } catch {} } return; }
        if (msg.type === "rtc-ice") { const pc = pcRef.current; if (pc && msg.candidate) { try { await pc.addIceCandidate(msg.candidate); } catch {} } return; }
        if (msg.type === "meta") {
          gotMeta = true;
          metaFiles = msg.files || [];
          setFiles(metaFiles);
          setTotalSize(msg.totalSize || 0);
          setPasswordRequired(!!msg.passwordRequired);
          setPhase((p) => (p === "downloading" || p === "done" ? p : "ready"));
        } else if (msg.type === "file-start") {
          if (seenResetSignal !== resetSignalRef.current) {
            seenResetSignal = resetSignalRef.current;
            receivedBytes = 0;
            startedPaths.clear();
            savedRef.current = []; setSaved([]);
            setSaveStarted({});
            autoSaveCountRef.current = 0;
          }
          if (!startedPaths.has(msg.path)) {
            startedPaths.add(msg.path);
          }
          current = { meta: msg, sink: new StreamSink(msg.name || "download") };
        } else if (msg.type === "chunk") {
          if (!current) return;
          const bytes = binary ?? base64ToBytes(msg.data);
          current.sink.write(bytes);
          receivedBytes += bytes.byteLength;
          setReceived(receivedBytes);
          const elapsed = (Date.now() - startedAtRef.current) / 1000;
          if (elapsed > 0.5) setSpeed(receivedBytes / elapsed);
        } else if (msg.type === "file-end") {
          if (!current) return;
          const blob = await current.sink.finish(current.meta.mime || metaFiles[msg.index]?.type || "application/octet-stream");
          const url = URL.createObjectURL(blob);
          const name = current.meta.name || current.meta.path?.split("/").pop() || "download";
          // Verify we really hold the whole file before offering to save it.
          if (blob.size !== current.meta.size) {
            setMessage(`Warning: ${name} arrived incomplete (${blob.size.toLocaleString()} of ${current.meta.size.toLocaleString()} bytes). You can still try saving it, or download again.`);
          }
          savedRef.current = [...savedRef.current.filter((x) => x.name !== name), { name, url, size: blob.size }]; setSaved([...savedRef.current]); setMessage("Received. Tap Save to keep it on this device.");
          // Best-effort automatic save, one file at a time, spaced out.
          // Phones may block this — the Save buttons below are the fix.
          triggerSave(url, name, 600 + autoSaveCountRef.current * 1200);
          autoSaveCountRef.current += 1;
          current = null;
        } else if (msg.type === "done") {
          setPhase("done");
        } else if (msg.type === "auth-failed") {
          setMessage("That password is wrong. Check it and try again.");
          setPassword("");
          pendingPasswordRef.current = null;
          autoStartedRef.current = false;
          resetSignalRef.current += 1;
          setPhase("ready");
        } else if (msg.type === "error") {
          setMessage(msg.message || "This link has reached its download limit (max 5).");
          setPhase("ready");
        } else if (msg.type === "expired") {
          setMessage("This link has expired. Ask the sender for a new one.");
          setPhase("ready");
        }
      };
      handleMsgRef.current = handleMsg;
      client.on("message", (_topic: string, payload: Buffer) => { try { void handleMsg(JSON.parse(payload.toString())); } catch {} });
      client.subscribe(replyTopic, { qos: 1 }, (err: any) => {
        if (err || cancelled) return;
        client.publish(requestTopic(id), JSON.stringify({ type: "hello", replyTopic }), { qos: 1 });
      });
      window.setTimeout(() => {
        if (!cancelled && !gotMeta) setPhase((p) => (p === "connecting" ? "offline" : p));
      }, 9000);
    })();
    return () => {
      cancelled = true;
      try {
        client?.end(true);
      } catch {
        /* ignore */
      }
    };
  }, [id, attempt]);

  const startDownload = (passwordOverride?: string) => {
    const client = clientRef.current;
    if (!client) return;
    setMessage("");
    savedRef.current = []; setSaved([]);
    setSaveStarted({});
    autoSaveCountRef.current = 0;
    setReceived(0);
    setSpeed(0);
    startedAtRef.current = Date.now();
    lastActivityRef.current = Date.now();
    resetSignalRef.current += 1;
    setPhase("downloading");
    let rtc = false;
    if (typeof RTCPeerConnection !== "undefined") {
      try {
        const pc = createPeerConnection((candidate) => client.publish(requestTopic(id), JSON.stringify({ type: "rtc-ice", replyTopic: replyTopicRef.current, candidate }), { qos: 1 }));
        pcRef.current = pc;
        pc.ondatachannel = (e) => { const ch = e.channel; ch.binaryType = "arraybuffer"; ch.onmessage = (ev) => { if (typeof ev.data === "string") { try { void handleMsgRef.current?.(JSON.parse(ev.data)); } catch {} } else void handleMsgRef.current?.({ type: "chunk" }, new Uint8Array(ev.data as ArrayBuffer)); }; };
        rtc = true;
      } catch { rtc = false; }
    }
    client.publish(
      requestTopic(id),
      JSON.stringify({ type: "download", replyTopic: replyTopicRef.current, password: passwordOverride ?? password, rtc }),
      { qos: 1 },
    );
  };

  // Coming from /receive with a password: connect automatically once the
  // sender's file list arrives, so Connect there really starts the download.
  useEffect(() => {
    if (phase === "ready" && pendingPasswordRef.current !== null && !autoStartedRef.current) {
      autoStartedRef.current = true;
      const pw = pendingPasswordRef.current;
      pendingPasswordRef.current = null;
      startDownload(pw);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {     if (phase !== "downloading") return;     const t = window.setInterval(() => {       if (Date.now() - lastActivityRef.current > 20000) {         setMessage("Transfer stalled — no data for 20 seconds. Keep the sender tab open and tap Download to retry.");         setPhase("ready");       }     }, 2000);     return () => window.clearInterval(t);   }, [phase]);    const markSaveStarted = (url: string) => setSaveStarted((s) => ({ ...s, [url]: true }));
  const saveAll = () => {
    saved.forEach((s, i) => {
      markSaveStarted(s.url);
      triggerSave(s.url, s.name, i * 900);
    });
  };
  const allSaveStarted = saved.length > 0 && saved.every((s) => saveStarted[s.url]);
  const percent = totalSize > 0 ? Math.min(100, Math.round((received / totalSize) * 100)) : 0;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteNav />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-card">
          {phase === "offline" ? (
            <>
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground"><Unplug className="size-6" aria-hidden="true" /></span>
              <h1 className="font-display mt-4 text-2xl font-extrabold">The sender isn't connected</h1>
              <p className="mt-2 text-muted-foreground">Files are sent live from the sender's browser, so this link only works while their tab is open. Ask them to keep it open, then try again.</p>
              <Button className="mt-6 font-bold" onClick={() => setAttempt((a) => a + 1)}>Try again</Button>
            </>
          ) : phase === "connecting" ? (
            <>
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground"><FileDown className="size-6" aria-hidden="true" /></span>
              <h1 className="font-display mt-4 text-2xl font-extrabold">Connecting to sender…</h1>
              <p className="mt-2 text-muted-foreground">Hold on while we reach the sender's browser.</p>
            </>
          ) : (
            <>
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">{phase === "done" ? <CheckCircle2 className="size-6" aria-hidden="true" /> : <FileDown className="size-6" aria-hidden="true" />}</span>
              <h1 className="font-display mt-4 text-2xl font-extrabold">{phase === "done" ? "Download complete" : "Files shared with you"}</h1>
              {phase === "done" && (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Tap Save to keep each file on this device.</p>
              )}
              <ul className={"mt-4 space-y-2 text-left" + (phase === "done" ? " hidden" : "")} data-testid="receive-files">
                {files.map((f) => (
                  <li key={f.path} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{f.path}</span><span className="text-muted-foreground">{formatBytes(f.size)} ({f.size.toLocaleString()} bytes)</span></li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-muted-foreground">Total {formatBytes(totalSize)}</p>
              {passwordRequired && phase !== "done" && (
                <label className="mt-4 block text-left text-sm font-medium">
                  <span className="flex items-center gap-2"><Lock className="size-4" /> Password</span>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter the password from the sender" data-testid="receive-password" className="mt-1 w-full rounded-md border bg-background px-3 py-2" />
                </label>
              )}
              {message && <p className={"mt-3 text-sm " + (phase === "done" ? "text-emerald-600" : /wrong|limit|expired|stalled|Warning/i.test(message) ? "text-destructive" : "text-muted-foreground")} data-testid="receive-message">{message}</p>}
              {phase === "downloading" && (
                <div className="mt-4">
                  <ProgressBar value={percent} label={"Receiving " + percent + "%"} />
                  <p className="mt-2 text-sm text-muted-foreground" data-testid="receive-progress">
                    Downloading… {percent}% · {formatBytes(received)} of {formatBytes(totalSize)}{speed > 0 ? " · " + formatBytes(speed) + "/s" : ""}
                  </p>
                </div>
              )}
              {saved.length > 0 && (
                <div className="mt-5 text-left" data-testid="receive-saved">
                  <p className="text-sm font-bold">Save your files ({saved.length} received)</p>
                  <ul className="mt-2 space-y-2">
                    {saved.map((s) => (
                      <li key={s.url} className="rounded-xl border bg-background p-3">
                        <p className="truncate text-sm font-medium">{s.name}</p>
                        <p className="text-xs text-muted-foreground">{formatBytes(s.size)} · {s.size.toLocaleString()} bytes{saveStarted[s.url] ? " · save started — check Downloads" : ""}</p>
                        <div className="mt-2 flex gap-2">
                          <a href={s.url} download={s.name} onClick={() => markSaveStarted(s.url)} data-testid="save-file" className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm font-bold text-primary-foreground">
                            <Save className="size-4" aria-hidden="true" /> Save
                          </a>
                          <a href={s.url} target="_blank" rel="noopener" data-testid="open-file" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-bold">
                            <ExternalLink className="size-4" aria-hidden="true" /> Open
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {saved.length > 1 && (
                    <Button variant="outline" className="mt-3 w-full font-bold" onClick={saveAll}>Save all {saved.length} files one by one</Button>
                  )}
                  {allSaveStarted && (
                    <p className="mt-3 rounded-xl bg-secondary px-3 py-2 text-sm font-medium" data-testid="save-started">Save started for every file. Please open your Downloads / Files app and confirm each file is there with the size shown above.</p>
                  )}
                </div>
              )}
              {phase !== "done" && (
                <Button className="mt-6 w-full font-bold" disabled={phase === "downloading"} onClick={() => startDownload()} data-testid="receive-download">
                  <Download className="size-4" />{phase === "downloading" ? "Downloading… " + percent + "%" : "Download"}
                </Button>
              )}
            </>
          )}
          <p className="mt-4 truncate font-mono text-xs text-muted-foreground">Link ID: {id}</p>
          <Button asChild variant="ghost" className="mt-2"><Link to="/receive">Receive with Link ID + password</Link></Button>
          <Button asChild variant="ghost" className="mt-2"><Link to="/" hash="send">Send your own files</Link></Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

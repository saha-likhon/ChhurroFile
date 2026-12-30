/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Download, FileDown, Lock, Unplug } from "lucide-react";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteNav } from "@/components/landing/SiteNav";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/transfer/ProgressBar";
import { formatBytes } from "@/lib/format";
import { base64ToBytes, connectRelay, randomId, requestTopic, type ShareFileMeta } from "@/lib/peer";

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
  const clientRef = useRef<any>(null);
  const replyTopicRef = useRef("");
  const startedAtRef = useRef(0);
  const lastActivityRef = useRef(0);
  const resetSignalRef = useRef(0);

  useEffect(() => {
    let client: any = null;
    let cancelled = false;
    let gotMeta = false;
    let current: { meta: ShareFileMeta; parts: BlobPart[] } | null = null;
    let receivedBytes = 0;
    let seenResetSignal = resetSignalRef.current;
    const startedPaths = new Set<string>();
    let metaFiles: ShareFileMeta[] = [];
    const replyTopic = "chhurrofile/" + id + "/res/" + randomId();
    replyTopicRef.current = replyTopic;
    setPhase("connecting");
    setMessage("");
    setSaved([]);
    setReceived(0);
    setSpeed(0);
    const timeout = setTimeout(() => { if (!gotMeta && !cancelled) setPhase("offline"); }, 20000);
    const helloTimer = setInterval(() => {
      if (!gotMeta && client) client.publish(requestTopic(id), JSON.stringify({ type: "hello", replyTopic }), { qos: 1 });
    }, 3000);
    connectRelay()
      .then((c) => {
        if (cancelled) { c.end(); return; }
        client = c;
        clientRef.current = c;
        c.on("message", (topic: string, payload: string) => {
          if (topic !== replyTopic) return;
          let data: any;
          try { data = JSON.parse(payload); } catch { return; }
          lastActivityRef.current = Date.now();
          if (data.type === "meta") {
            gotMeta = true;
            metaFiles = data.files || [];
            setFiles(metaFiles);
            setTotalSize(data.totalSize || 0);
            setPasswordRequired(!!data.passwordRequired);
            setPhase((p) => (p === "downloading" || p === "done" ? p : "ready"));
            return;
          }
          if (data.type === "auth-failed") {
            setMessage("Wrong password. Check it and try again.");
            setPhase("ready");
            setSpeed(0);
            return;
          }
          if (data.type === "error") {
            setMessage(data.message || "This share is no longer available.");
            setPhase((p) => (p === "downloading" ? "ready" : p));
            setSpeed(0);
            return;
          }
          if (resetSignalRef.current !== seenResetSignal) {
            // A fresh Download click (or a re-stream after a dropped
            // connection) restarts counting from zero.
            seenResetSignal = resetSignalRef.current;
            receivedBytes = 0;
            startedPaths.clear();
            current = null;
            setSaved([]);
          }
          if (data.type === "file-start") {
            if (startedPaths.has(data.path) && receivedBytes > 0) {
              // Sender is re-streaming from the start after a drop.
              receivedBytes = 0;
              startedPaths.clear();
              setSaved([]);
              startedAtRef.current = Date.now();
            }
            startedPaths.add(data.path);
            const known = metaFiles.find((f) => f.path === data.path);
            current = { meta: { name: data.name, path: data.path, size: data.size, type: known?.type || "application/octet-stream" }, parts: [] };
            return;
          }
          if (data.type === "chunk" && current) {
            const bytes = base64ToBytes(data.data);
            current.parts.push(bytes as BlobPart);
            receivedBytes += bytes.length;
            setReceived(receivedBytes);
            const elapsed = (Date.now() - startedAtRef.current) / 1000;
            if (elapsed > 0.2) setSpeed(receivedBytes / elapsed);
            return;
          }
          if (data.type === "file-end" && current) {
            const blob = new Blob(current.parts, { type: current.meta.type });
            const url = URL.createObjectURL(blob);
            const entry = { name: current.meta.name, url, size: blob.size };
            setSaved((prev) => [...prev.filter((s) => s.name !== entry.name), entry]);
            const a = document.createElement("a");
            a.href = url;
            a.download = current.meta.name;
            document.body.appendChild(a);
            a.click();
            a.remove();
            current = null;
            return;
          }
          if (data.type === "done") {
            setPhase("done");
            setMessage("");
            return;
          }
        });
        c.subscribe(replyTopic, { qos: 1 }, () => {
          c.publish(requestTopic(id), JSON.stringify({ type: "hello", replyTopic }), { qos: 1 });
        });
      })
      .catch(() => { if (!cancelled) setPhase("offline"); });
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      clearInterval(helloTimer);
      if (client) client.end();
      clientRef.current = null;
    };
  }, [id, attempt]);

  // Never sit at "Downloading... 0%" forever: if nothing arrives for
  // 20 seconds, surface a retry instead of an endless spinner.
  useEffect(() => {
    if (phase !== "downloading") return;
    const timer = setInterval(() => {
      if (Date.now() - lastActivityRef.current > 20000) {
        setMessage("Download stalled — the sender may have closed their tab. Ask them to keep it open, then tap Download to retry.");
        setSpeed(0);
        setPhase("ready");
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const percent = totalSize > 0 ? Math.min(100, Math.round((received / totalSize) * 100)) : 0;

  function startDownload() {
    if (!clientRef.current) return;
    setMessage("");
    setReceived(0);
    setSpeed(0);
    setSaved([]);
    resetSignalRef.current += 1;
    startedAtRef.current = Date.now();
    lastActivityRef.current = Date.now();
    setPhase("downloading");
    clientRef.current.publish(requestTopic(id), JSON.stringify({ type: "download", password, replyTopic: replyTopicRef.current }), { qos: 1 });
  }

  return (
    <div className="flex min-h-screen flex-col">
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
              <ul className="mt-4 space-y-2 text-left" data-testid="receive-files">
                {files.map((f) => (
                  <li key={f.path} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{f.path}</span><span className="text-muted-foreground">{formatBytes(f.size)}</span></li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-muted-foreground">Total {formatBytes(totalSize)}</p>
              {passwordRequired && phase !== "done" && (
                <label className="mt-4 block text-left text-sm font-medium">
                  <span className="flex items-center gap-2"><Lock className="size-4" /> Password</span>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter the password from the sender" data-testid="receive-password" className="mt-1 w-full rounded-md border bg-background px-3 py-2" />
                </label>
              )}
              {message && <p className="mt-3 text-sm text-destructive" data-testid="receive-message">{message}</p>}
              {phase === "downloading" && (
                <div className="mt-4">
                  <ProgressBar value={percent} label={"Receiving " + percent + "%"} />
                  <p className="mt-2 text-sm text-muted-foreground" data-testid="receive-progress">
                    Downloading… {percent}% · {formatBytes(received)} of {formatBytes(totalSize)}{speed > 0 ? " · " + formatBytes(speed) + "/s" : ""}
                  </p>
                </div>
              )}
              {saved.length > 0 && (
                <ul className="mt-4 space-y-2 text-left">
                  {saved.map((s) => (<li key={s.name}><a href={s.url} download={s.name} className="text-sm font-medium underline">Save {s.name} ({formatBytes(s.size)})</a></li>))}
                </ul>
              )}
              {phase !== "done" && (
                <Button className="mt-6 w-full font-bold" disabled={phase === "downloading"} onClick={startDownload} data-testid="receive-download">
                  <Download className="size-4" />{phase === "downloading" ? "Downloading… " + percent + "%" : "Download"}
                </Button>
              )}
            </>
          )}
          <p className="mt-4 truncate font-mono text-xs text-muted-foreground">Link ID: {id}</p>
          <Button asChild variant="ghost" className="mt-2"><Link to="/" hash="send">Send your own files</Link></Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

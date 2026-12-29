/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Download, FileDown, Lock, Unplug } from "lucide-react";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteNav } from "@/components/landing/SiteNav";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/transfer/ProgressBar";
import { formatBytes } from "@/lib/format";
import { loadPeerCtor, peerIdFor, type ShareFileMeta } from "@/lib/peer";

export const Route = createFileRoute("/d/$id")({
  head: () => ({
    meta: [
      { title: "Download files — ChhurroFile" },
      { name: "description", content: "Someone shared files with you using ChhurroFile." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Files shared with ChhurroFile" },
      {
        property: "og:description",
        content: "Open this link to download files sent directly from the sender's browser.",
      },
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
  const [saved, setSaved] = useState<Saved[]>([]);
  const connRef = useRef<any>(null);

  useEffect(() => {
    let peer: any = null;
    let cancelled = false;
    let gotMeta = false;
    let current: { meta: ShareFileMeta; parts: BlobPart[] } | null = null;
    let receivedBytes = 0;
    setPhase("connecting");
    setMessage("");
    setSaved([]);
    setReceived(0);

    const timeout = setTimeout(() => {
      if (!gotMeta && !cancelled) setPhase("offline");
    }, 20000);

    loadPeerCtor()
      .then((Peer) => {
        if (cancelled) return;
        peer = new Peer();
        peer.on("open", () => {
          const conn = peer.connect(peerIdFor(id), { reliable: true });
          connRef.current = conn;
          conn.on("data", async (data: any) => {
            if (data instanceof ArrayBuffer || data instanceof Uint8Array || data instanceof Blob) {
              const buf =
                data instanceof Blob ? await data.arrayBuffer() : data;
              if (current) current.parts.push(buf as BlobPart);
              receivedBytes += (buf as ArrayBuffer).byteLength;
              setReceived(receivedBytes);
              return;
            }
            if (!data || typeof data !== "object") return;
            if (data.type === "meta") {
              gotMeta = true;
              clearTimeout(timeout);
              setFiles(data.files || []);
              setTotalSize(data.totalSize || 0);
              setPasswordRequired(Boolean(data.passwordRequired));
              setPhase("ready");
            } else if (data.type === "auth-failed" || data.type === "error") {
              setMessage(data.message || "Something went wrong.");
              setPhase("ready");
            } else if (data.type === "file-start") {
              current = {
                meta: { name: data.name, path: data.path, size: data.size, type: data.type },
                parts: [],
              };
            } else if (data.type === "file-end") {
              if (current) {
                const blob = new Blob(current.parts, { type: current.meta.type });
                const url = URL.createObjectURL(blob);
                const name = current.meta.name;
                setSaved((prev) => [...prev, { name, url, size: blob.size }]);
                const a = document.createElement("a");
                a.href = url;
                a.download = name;
                document.body.appendChild(a);
                a.click();
                a.remove();
                current = null;
              }
            } else if (data.type === "done") {
              setPhase("done");
              setMessage("Download complete.");
            }
          });
          conn.on("error", () => {
            if (!gotMeta) setPhase("offline");
          });
        });
        peer.on("error", (err: any) => {
          if (err && err.type === "peer-unavailable") setPhase("offline");
          else if (!gotMeta) setPhase("offline");
        });
      })
      .catch(() => setPhase("offline"));

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      if (peer) peer.destroy();
    };
  }, [id, attempt]);

  const percent =
    totalSize > 0 ? Math.min(100, Math.round((received / totalSize) * 100)) : 0;

  function startDownload() {
    if (!connRef.current) return;
    setMessage("");
    setReceived(0);
    setSaved([]);
    setPhase("downloading");
    connRef.current.send({ type: "download", password });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteNav />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-card">
          {phase === "offline" ? (
            <>
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                <Unplug className="size-6" aria-hidden="true" />
              </span>
              <h1 className="font-display mt-4 text-2xl font-extrabold">
                The sender isn't connected
              </h1>
              <p className="mt-2 text-muted-foreground">
                Files are sent straight from the sender's browser, so this link only works while
                their tab is open. Ask them to keep it open, then try again.
              </p>
              <Button className="mt-6 font-bold" onClick={() => setAttempt((a) => a + 1)}>
                Try again
              </Button>
            </>
          ) : phase === "connecting" ? (
            <>
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                <FileDown className="size-6" aria-hidden="true" />
              </span>
              <h1 className="font-display mt-4 text-2xl font-extrabold">Connecting to sender…</h1>
              <p className="mt-2 text-muted-foreground">
                Hold on while we reach the sender's browser.
              </p>
            </>
          ) : (
            <>
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                {phase === "done" ? (
                  <CheckCircle2 className="size-6" aria-hidden="true" />
                ) : (
                  <FileDown className="size-6" aria-hidden="true" />
                )}
              </span>
              <h1 className="font-display mt-4 text-2xl font-extrabold">
                {phase === "done" ? "Download complete" : "Files shared with you"}
              </h1>
              <ul className="mt-4 space-y-2 text-left" data-testid="receive-files">
                {files.map((f) => (
                  <li key={f.path} className="flex items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{f.path}</span>
                    <span className="text-muted-foreground">{formatBytes(f.size)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-muted-foreground">Total {formatBytes(totalSize)}</p>
              {passwordRequired && phase !== "done" && (
                <label className="mt-4 block text-left text-sm font-medium">
                  <span className="flex items-center gap-2">
                    <Lock className="size-4" /> Password
                  </span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter the password from the sender"
                    data-testid="receive-password"
                    className="mt-1 w-full rounded-md border bg-background px-3 py-2"
                  />
                </label>
              )}
              {message && (
                <p className="mt-3 text-sm text-destructive" data-testid="receive-message">
                  {message}
                </p>
              )}
              {phase === "downloading" && (
                <div className="mt-4">
                  <ProgressBar value={percent} label={"Receiving " + percent + "%"} />
                </div>
              )}
              {saved.length > 0 && (
                <ul className="mt-4 space-y-2 text-left">
                  {saved.map((s) => (
                    <li key={s.name}>
                      <a href={s.url} download={s.name} className="text-sm font-medium underline">
                        Save {s.name} ({formatBytes(s.size)})
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {phase !== "done" && (
                <Button
                  className="mt-6 w-full font-bold"
                  disabled={phase === "downloading"}
                  onClick={startDownload}
                  data-testid="receive-download"
                >
                  <Download className="size-4" />
                  {phase === "downloading" ? "Downloading…" : "Download"}
                </Button>
              )}
            </>
          )}
          <p className="mt-4 truncate font-mono text-xs text-muted-foreground">Link ID: {id}</p>
          <Button asChild variant="ghost" className="mt-2">
            <Link to="/" hash="send">
              Send your own files
            </Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

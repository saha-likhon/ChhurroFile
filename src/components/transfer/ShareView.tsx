/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, Lock, Plus, Radio, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes, formatCountdown } from "@/lib/format";
import { MAX_DOWNLOADERS, MAX_PASSWORD_ATTEMPTS } from "@/lib/share-rules";
import { CHUNK_SIZE, loadPeerCtor, peerIdFor } from "@/lib/peer";
import { CopyButton } from "./CopyButton";
import { ProgressBar } from "./ProgressBar";
import { iconFor, totalSize, type PickedFile } from "./files";

export type Share = {
  id: string;
  url: string;
  password: string | null;
  expiresAt: number;
  expiryLabel: string;
};

type Props = { share: Share; files: PickedFile[]; onReset: () => void };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ShareView({ share, files, onReset }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [status, setStatus] = useState("Connecting…");
  const [downloaders, setDownloaders] = useState(0);
  const [sentBytes, setSentBytes] = useState(0);
  const downloadsRef = useRef(0);
  const failedRef = useRef(0);
  const total = totalSize(files);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let peer: any = null;
    let cancelled = false;
    const meta = files.map((f) => ({
      name: f.file.name,
      path: f.path,
      size: f.file.size,
      type: f.file.type || "application/octet-stream",
    }));

    async function sendFiles(conn: any) {
      setSentBytes(0);
      let sent = 0;
      for (let i = 0; i < files.length; i++) {
        const file = files[i].file;
        conn.send({ type: "file-start", index: i, ...meta[i] });
        let offset = 0;
        while (offset < file.size) {
          const chunk = await file.slice(offset, offset + CHUNK_SIZE).arrayBuffer();
          while (conn.dataChannel && conn.dataChannel.bufferedAmount > 1024 * 1024) {
            await sleep(50);
          }
          conn.send(chunk);
          offset += chunk.byteLength;
          sent += chunk.byteLength;
          setSentBytes(sent);
        }
        conn.send({ type: "file-end", index: i });
      }
      conn.send({ type: "done" });
      downloadsRef.current += 1;
      setDownloaders(downloadsRef.current);
      setStatus("Download complete. Still sharing — keep this tab open.");
    }

    loadPeerCtor()
      .then((Peer) => {
        if (cancelled) return;
        peer = new Peer(peerIdFor(share.id));
        peer.on("open", () => setStatus("Live — waiting for a downloader. Keep this tab open."));
        peer.on("error", (err: any) => {
          if (err && err.type === "unavailable-id") {
            setStatus("This link is already being hosted in another tab.");
          } else {
            setStatus("Connection problem. Check your internet and keep this tab open.");
          }
        });
        peer.on("connection", (conn: any) => {
          conn.on("open", () => {
            setStatus("A downloader connected.");
            conn.send({
              type: "meta",
              passwordRequired: Boolean(share.password),
              files: meta,
              totalSize: total,
              expiresAt: share.expiresAt,
            });
          });
          conn.on("data", async (data: any) => {
            if (!data || data.type !== "download") return;
            if (Date.now() > share.expiresAt) {
              conn.send({ type: "error", message: "This link has expired." });
              return;
            }
            if (downloadsRef.current >= MAX_DOWNLOADERS) {
              conn.send({ type: "error", message: "This link has reached its download limit." });
              return;
            }
            if (share.password && data.password !== share.password) {
              failedRef.current += 1;
              const left = Math.max(0, MAX_PASSWORD_ATTEMPTS - failedRef.current);
              conn.send({
                type: "auth-failed",
                message:
                  left > 0
                    ? "Incorrect password. " + left + " attempts left."
                    : "Too many incorrect passwords. This link is locked.",
              });
              return;
            }
            if (failedRef.current >= MAX_PASSWORD_ATTEMPTS) {
              conn.send({ type: "error", message: "This link is locked." });
              return;
            }
            try {
              setStatus("Sending files…");
              await sendFiles(conn);
            } catch {
              setStatus("A transfer was interrupted. Still sharing.");
            }
          });
        });
      })
      .catch(() => setStatus("Could not start sharing. Check your internet connection."));

    return () => {
      cancelled = true;
      if (peer) peer.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [share.id]);

  const remaining = share.expiresAt - now;
  const expired = remaining <= 0;
  const percent = total > 0 ? Math.min(100, Math.round((sentBytes / total) * 100)) : 0;

  return (
    <div className="space-y-4" data-testid="share-created">
      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <CheckCircle2 className="size-4 text-primary" /> Your share link is ready
      </div>
      <div className="flex gap-2">
        <input
          readOnly
          value={share.url}
          data-testid="share-url"
          className="min-w-0 flex-1 rounded-md border bg-muted px-3 py-2 text-sm"
          onFocus={(e) => e.target.select()}
        />
        <CopyButton value={share.url} label="Copy link" />
      </div>
      {share.password && (
        <div className="flex items-center gap-2 text-sm">
          <Lock className="size-4" /> Password:{" "}
          <code data-testid="share-password" className="rounded bg-muted px-2 py-1">
            {share.password}
          </code>
          <CopyButton value={share.password} label="Copy password" />
        </div>
      )}
      <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="share-status">
        <Radio className="size-4" /> {expired ? "This link has expired." : status}
      </p>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg border p-3">
          <Clock className="mb-1 size-4" />
          {expired ? "Expired" : "Expires in " + formatCountdown(remaining)}
          <div className="text-muted-foreground">{share.expiryLabel}</div>
        </div>
        <div className="rounded-lg border p-3">
          <Users className="mb-1 size-4" />
          {downloaders} of {MAX_DOWNLOADERS} downloads used
          <div className="text-muted-foreground">The link closes after the fifth download.</div>
        </div>
      </div>
      <ul className="space-y-2">
        {files.map((f) => {
          const Icon = iconFor(f.file.name);
          return (
            <li key={f.path} className="flex items-center gap-2 text-sm">
              <Icon className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{f.path}</span>
              <span className="text-muted-foreground">{formatBytes(f.file.size)}</span>
            </li>
          );
        })}
      </ul>
      {sentBytes > 0 && (
        <ProgressBar value={percent} label={"Sent " + percent + "%"} />
      )}
      <p className="text-sm text-muted-foreground">
        Files travel straight from this browser to the downloader. Nothing is uploaded to a
        server, so keep this tab open until the download finishes.
      </p>
      <Button type="button" variant="outline" onClick={onReset}>
        <Plus className="size-4" /> Send more files
      </Button>
    </div>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, Lock, Plus, Radio, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes, formatCountdown } from "@/lib/format";
import { MAX_DOWNLOADERS, MAX_PASSWORD_ATTEMPTS } from "@/lib/share-rules";
import { CHUNK_SIZE, bytesToBase64, createPeerConnection, RTC_CHUNK_SIZE, sendChannel, waitChannelOpen, connectRelay, requestTopic } from "@/lib/peer";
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
    let client: any = null;
    let cancelled = false;
    const meta = files.map((f) => ({
      name: f.file.name,
      path: f.path,
      size: f.file.size,
      type: f.file.type || "application/octet-stream",
    }));

    connectRelay()
      .then((c) => {
        if (cancelled) { c.end(true); return; }
        client = c;
        const publish = (topic: string, payload: any) =>
          client.publish(topic, JSON.stringify(payload), { qos: 1 });
        client.subscribe(requestTopic(share.id), { qos: 1 }, () => {
          setStatus("Live — waiting for a downloader. Keep this tab open.");
        });
        const rtcPeers = new Map<string, RTCPeerConnection>();
      client.on("message", async (_topic: string, raw: any) => {
          let data: any;
          try { data = JSON.parse(raw.toString()); } catch { return; }
          if (!data || !data.replyTopic) return;
          const reply = data.replyTopic as string;
          if (data.type === "rtc-answer" && data.replyTopic) { const pc = rtcPeers.get(data.replyTopic); if (pc && data.sdp) { try { await pc.setRemoteDescription(data.sdp); } catch {} } return; }
        if (data.type === "rtc-ice" && data.replyTopic) { const pc = rtcPeers.get(data.replyTopic); if (pc && data.candidate) { try { await pc.addIceCandidate(data.candidate); } catch {} } return; }
        if (data.type === "hello") {
            setStatus("A downloader connected.");
            publish(reply, {
              type: "meta",
              passwordRequired: Boolean(share.password),
              files: meta,
              totalSize: total,
              expiresAt: share.expiresAt,
            });
            return;
          }
          if (data.type !== "download") return;
          if (Date.now() > share.expiresAt) {
            publish(reply, { type: "error", message: "This link has expired." });
            return;
          }
          if (downloadsRef.current >= MAX_DOWNLOADERS) {
            publish(reply, { type: "error", message: "This link has reached its download limit." });
            return;
          }
          if (failedRef.current >= MAX_PASSWORD_ATTEMPTS) {
            publish(reply, { type: "error", message: "This link is locked." });
            return;
          }
          if (share.password && data.password !== share.password) {
            failedRef.current += 1;
            const left = Math.max(0, MAX_PASSWORD_ATTEMPTS - failedRef.current);
            publish(reply, {
              type: "auth-failed",
              message: left > 0 ? "Incorrect password. " + left + " attempts left." : "Too many incorrect passwords. This link is locked.",
            });
            return;
          }
          try {
            setStatus("Sending files…");
            setSentBytes(0);
        let channel: RTCDataChannel | null = null;
        if (data.rtc && typeof RTCPeerConnection !== "undefined") {
          try {
            const pc = createPeerConnection((candidate) => publish(reply, { type: "rtc-ice", candidate }));
            rtcPeers.set(reply, pc);
            channel = pc.createDataChannel("files", { ordered: true });
            channel.binaryType = "arraybuffer";
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            publish(reply, { type: "rtc-offer", sdp: pc.localDescription });
            await waitChannelOpen(channel, 10000);
            setStatus("Direct connection - streaming peer-to-peer.");
          } catch { channel = null; setStatus("Direct connection unavailable - using relay."); }
        }
        const sendMsg = async (m: Record<string, unknown>) => { if (channel) channel.send(JSON.stringify(m)); else await publish(reply, m); };
            let sent = 0;
            for (let i = 0; i < files.length; i++) {
              const file = files[i].file;
              await sendMsg({ ...meta[i], mime: meta[i].type, type: "file-start", index: i });
              let offset = 0;
              while (offset < file.size) {
                const buf = await file.slice(offset, offset + CHUNK_SIZE).arrayBuffer();
                if (channel) await sendChannel(channel, buf); else await publish(reply, { type: "chunk", index: i, data: bytesToBase64(new Uint8Array(buf)) });
                offset += buf.byteLength;
                sent += buf.byteLength;
                setSentBytes(sent);
              }
              await sendMsg({ type: "file-end", index: i });
            }
            await sendMsg({ type: "done" });
            downloadsRef.current += 1;
            setDownloaders(downloadsRef.current);
            setStatus("Download complete. Still sharing — keep this tab open.");
          } catch {
            setStatus("A transfer was interrupted. Still sharing.");
          }
        });
      })
      .catch(() => setStatus("Could not start sharing. Check your internet connection."));

    return () => {
      cancelled = true;
      if (client) client.end(true);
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
        <input readOnly value={share.url} data-testid="share-url" className="min-w-0 flex-1 rounded-md border bg-muted px-3 py-2 text-sm" onFocus={(e) => e.target.select()} />
        <CopyButton value={share.url} label="Copy link" />
      </div>
      {share.password && (
        <div className="flex items-center gap-2 text-sm">
          <Lock className="size-4" /> Password:{" "}
          <code data-testid="share-password" className="rounded bg-muted px-2 py-1">{share.password}</code>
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
          const Icon = iconFor(f.file);
          return (
            <li key={f.path} className="flex items-center gap-2 text-sm">
              <Icon className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{f.path}</span>
              <span className="text-muted-foreground">{formatBytes(f.file.size)}</span>
            </li>
          );
        })}
      </ul>
      {sentBytes > 0 && <ProgressBar value={percent} label={"Sent " + percent + "%"} />}
      <p className="text-sm text-muted-foreground">
        Files stream live from this browser to the downloader and are never stored on a server, so keep this tab open until the download finishes.
      </p>
      <Button type="button" variant="outline" onClick={onReset}>
        <Plus className="size-4" /> Send more files
      </Button>
    </div>
  );
}

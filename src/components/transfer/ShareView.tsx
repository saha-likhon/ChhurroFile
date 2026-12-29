import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleSlash,
  Clock,
  Download,
  Lock,
  Pause,
  Play,
  Plus,
  Radio,
  ShieldAlert,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { formatBytes, formatCountdown, formatEta, formatSpeed } from "@/lib/format";
import {
  INITIAL_ATTEMPTS,
  MAX_DOWNLOADERS,
  MAX_PASSWORD_ATTEMPTS,
  attemptsRemaining,
  canAcceptDownloader,
  isLocked,
  registerAttempt,
} from "@/lib/share-rules";
import { useSimulatedTransfer } from "@/hooks/use-simulated-transfer";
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

export function ShareView({ share, files, onReset }: Props) {
  const [tab, setTab] = useState("link");
  const [now, setNow] = useState(() => Date.now());
  const [downloaders, setDownloaders] = useState(0);
  const [attempts, setAttempts] = useState(INITIAL_ATTEMPTS);
  const total = totalSize(files);
  const sim = useSimulatedTransfer(total);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const remaining = share.expiresAt - now;
  const expired = remaining <= 0;
  const locked = isLocked(attempts);
  const busy = sim.status === "running" || sim.status === "paused";
  const full = !canAcceptDownloader(downloaders);
  const canStart = !expired && !locked && !full && !busy;

  const startDownload = () => {
    if (!canStart) return;
    setDownloaders((d) => d + 1);
    sim.start();
    setTab("live");
  };

  const status = expired
    ? { label: "Expired", cls: "bg-secondary text-muted-foreground" }
    : locked
      ? { label: "Locked", cls: "bg-destructive-soft text-destructive" }
      : full
        ? { label: "Limit reached", cls: "bg-secondary text-muted-foreground" }
        : { label: "Active", cls: "bg-success-soft text-success" };

  return (
    <div className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold">Your link is ready</h2>
            <p className="tabular truncate text-sm text-muted-foreground">
              {files.length} {files.length === 1 ? "file" : "files"} · {formatBytes(total)}
            </p>
          </div>
        </div>
        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", status.cls)}>
          {status.label}
        </span>
      </div>

      <div role="alert" className="mt-4 flex gap-3 rounded-lg border border-primary/50 bg-orange-soft p-3.5">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-orange-ink" aria-hidden="true" />
        <p className="text-sm leading-snug">
          <strong className="font-bold">Keep this tab open</strong> — your files are sent directly from
          your browser. Closing it stops the transfer.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-4">
        <TabsList className="grid h-10 w-full grid-cols-3 bg-secondary">
          <TabsTrigger value="link" className="font-semibold">Share link</TabsTrigger>
          <TabsTrigger value="live" className="gap-1.5 font-semibold">
            Live transfer
            {busy && <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />}
          </TabsTrigger>
          <TabsTrigger value="receiver" className="font-semibold">Receiver view</TabsTrigger>
        </TabsList>

        <TabsContent value="link" className="mt-4 space-y-3">
          <Field label="Share link">
            <span className="min-w-0 flex-1 truncate font-mono text-sm" data-testid="share-url">{share.url}</span>
            <CopyButton value={share.url} label="Copy share link" />
          </Field>
          {share.password ? (
            <Field label="Password">
              <span className="min-w-0 flex-1 truncate font-mono text-sm font-semibold" data-testid="share-password">
                {share.password}
              </span>
              <CopyButton value={share.password} label="Copy password" />
            </Field>
          ) : (
            <p className="rounded-lg border bg-background px-3 py-2.5 text-sm text-muted-foreground">
              No password set — anyone with the link can download.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border bg-background p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Clock className="size-3.5" aria-hidden="true" /> Expires in
              </p>
              <p className="tabular mt-1 font-mono text-lg font-semibold" data-testid="countdown">
                {expired ? "Expired" : formatCountdown(remaining)}
              </p>
              <p className="text-xs text-muted-foreground">Set to {share.expiryLabel}</p>
            </div>
            <div className="rounded-lg border bg-background p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Users className="size-3.5" aria-hidden="true" /> Downloaders used
              </p>
              <p className="tabular mt-1 font-mono text-lg font-semibold" data-testid="downloaders">
                {downloaders}/{MAX_DOWNLOADERS}
              </p>
              <div className="mt-1.5 flex gap-1" aria-hidden="true">
                {Array.from({ length: MAX_DOWNLOADERS }, (_, i) => (
                  <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < downloaders ? "bg-primary" : "bg-input")} />
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="button" variant="outline" className="flex-1 bg-card font-semibold" onClick={() => setTab("receiver")}>
              Preview receiver view
            </Button>
            <Button type="button" className="flex-1 bg-navy font-semibold text-navy-foreground hover:bg-navy-2" onClick={onReset}>
              <Plus /> Create another link
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="live" className="mt-4">
          <LiveTransfer
            files={files}
            sim={sim}
            downloaders={downloaders}
            canStart={canStart}
            blockedReason={expired ? "This link has expired." : locked ? "This link is locked." : full ? `All ${MAX_DOWNLOADERS} downloads have been used.` : null}
            onStart={startDownload}
          />
        </TabsContent>

        <TabsContent value="receiver" className="mt-4">
          <ReceiverPreview
            share={share}
            files={files}
            total={total}
            expired={expired}
            full={full}
            busy={busy}
            attempts={attempts}
            onAttempt={(pw) => setAttempts((a) => registerAttempt(a, pw === share.password))}
            onDownload={startDownload}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-muted-foreground">{label}</p>
      <div className="flex items-center gap-2 rounded-lg border bg-background py-1.5 pr-1.5 pl-3">{children}</div>
    </div>
  );
}

function LiveTransfer({
  files,
  sim,
  downloaders,
  canStart,
  blockedReason,
  onStart,
}: {
  files: PickedFile[];
  sim: ReturnType<typeof useSimulatedTransfer>;
  downloaders: number;
  canStart: boolean;
  blockedReason: string | null;
  onStart: () => void;
}) {
  const { status, sent, speed, total } = sim;
  const pct = (sent / total) * 100;

  if (status === "idle") {
    return (
      <div className="rounded-xl border bg-background px-4 py-8 text-center">
        <span className="relative mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-card text-navy-3 ring-1 ring-border">
          <Radio className="size-5" aria-hidden="true" />
        </span>
        <p className="font-semibold">Waiting for a downloader</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
          Progress appears here the moment someone opens your link and starts downloading.
        </p>
        <Button type="button" className="mt-4 font-semibold" onClick={onStart} disabled={!canStart}>
          <Play /> Simulate a downloader
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">
          {blockedReason ?? "Demo — plays a sample transfer so you can see this screen."}
        </p>
      </div>
    );
  }

  const done = status === "completed";
  const failed = status === "cancelled";
  const eta = speed > 0 ? (total - sent) / speed : Number.NaN;
  let offset = 0;

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-navy p-4 text-navy-foreground">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-navy-muted uppercase">
              {done ? (
                <><CheckCircle2 className="size-4 text-primary" aria-hidden="true" /> Transfer complete</>
              ) : failed ? (
                <><XCircle className="size-4 text-primary" aria-hidden="true" /> Transfer failed — cancelled</>
              ) : status === "paused" ? (
                <><Pause className="size-4" aria-hidden="true" /> Paused</>
              ) : (
                <>
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-70 motion-reduce:animate-none" />
                    <span className="relative inline-flex size-2 rounded-full bg-primary" />
                  </span>
                  Sending to downloader {downloaders}
                </>
              )}
            </p>
            <p className="tabular font-display mt-1 text-4xl leading-none font-extrabold" data-testid="overall-percent">
              {Math.floor(pct)}%
            </p>
          </div>
          {!done && !failed && (
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-navy-3 bg-navy-2 font-semibold text-navy-foreground hover:bg-navy-3 hover:text-navy-foreground"
                onClick={status === "paused" ? sim.resume : sim.pause}
              >
                {status === "paused" ? <><Play /> Resume</> : <><Pause /> Pause</>}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-navy-3 bg-navy-2 font-semibold text-navy-foreground hover:bg-destructive hover:text-destructive-foreground"
                onClick={sim.cancel}
              >
                <X /> Cancel
              </Button>
            </div>
          )}
        </div>
        <ProgressBar
          value={pct}
          label="Overall progress"
          tone={failed ? "muted" : "primary"}
          className="mt-3 h-2.5 bg-navy-3"
        />
        <dl className="tabular mt-3 grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-sm sm:grid-cols-4">
          <Stat k="Transferred" v={`${formatBytes(sent)} / ${formatBytes(total)}`} />
          <Stat k="Speed" v={status === "running" ? formatSpeed(speed) : "—"} />
          <Stat k="Time left" v={done ? "Done" : status === "running" ? formatEta(eta) : "—"} />
          <Stat k="Downloaders" v={`${downloaders}/${MAX_DOWNLOADERS}`} />
        </dl>
      </div>

      <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1" aria-label="Per-file progress">
        {files.map((f) => {
          const size = Math.max(1, f.file.size);
          const fileSent = Math.max(0, Math.min(size, sent - offset));
          offset += f.file.size;
          const filePct = done ? 100 : (fileSent / size) * 100;
          const complete = filePct >= 100;
          const Icon = iconFor(f.file);
          const state = complete ? "Done" : failed ? "Failed" : filePct > 0 ? `${Math.floor(filePct)}%` : "Queued";
          return (
            <li key={f.id} className="rounded-lg border bg-background px-3 py-2">
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5">
                <Icon className="size-4 text-navy-3" aria-hidden="true" />
                <span className="truncate text-sm font-medium">{f.path}</span>
                <span
                  className={cn(
                    "tabular font-mono text-xs font-semibold",
                    complete ? "text-success" : failed ? "text-destructive" : "text-muted-foreground",
                  )}
                >
                  {state}
                </span>
              </div>
              <ProgressBar
                value={filePct}
                label={`${f.path} progress`}
                tone={complete ? "success" : failed ? "destructive" : "primary"}
                className="mt-2 h-1.5"
              />
            </li>
          );
        })}
      </ul>

      {(done || failed) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {done
              ? `${downloaders} of ${MAX_DOWNLOADERS} downloads used.`
              : "The recipient can retry while the link is active."}
            {blockedReason ? ` ${blockedReason}` : ""}
          </p>
          <Button type="button" variant="outline" size="sm" className="bg-card font-semibold" onClick={onStart} disabled={!canStart}>
            <Play /> Simulate another downloader
          </Button>
        </div>
      )}
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="font-sans text-xs text-navy-muted">{k}</dt>
      <dd className="font-semibold">{v}</dd>
    </div>
  );
}

function ReceiverPreview({
  share,
  files,
  total,
  expired,
  full,
  busy,
  attempts,
  onAttempt,
  onDownload,
}: {
  share: Share;
  files: PickedFile[];
  total: number;
  expired: boolean;
  full: boolean;
  busy: boolean;
  attempts: typeof INITIAL_ATTEMPTS;
  onAttempt: (password: string) => void;
  onDownload: () => void;
}) {
  const [value, setValue] = useState("");
  const locked = isLocked(attempts);
  const unlocked = share.password === null || attempts.unlocked;
  const left = attemptsRemaining(attempts);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!value) return;
    onAttempt(value);
    setValue("");
  };

  return (
    <div>
      <p className="mb-2 text-xs text-muted-foreground">Preview — this is what your recipient sees.</p>
      <div className="overflow-hidden rounded-xl border bg-background">
        <div className="flex items-center gap-2 border-b bg-secondary px-3 py-2">
          <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate font-mono text-xs text-muted-foreground">{share.url}</span>
        </div>
        <div className="p-4">
          {expired ? (
            <Blocked icon={Clock} title="This link has expired" text="Ask the sender to create a new link." />
          ) : locked ? (
            <Blocked
              icon={ShieldAlert}
              title={`Link locked after ${MAX_PASSWORD_ATTEMPTS} incorrect attempts`}
              text="This link can no longer be opened. Ask the sender for a new one."
              danger
            />
          ) : !unlocked ? (
            <form onSubmit={submit}>
              <p className="font-display text-lg font-bold">Enter the password to download</p>
              <p className="tabular mt-0.5 text-sm text-muted-foreground">
                {files.length} {files.length === 1 ? "file" : "files"} · {formatBytes(total)} · sent with ChhurroFile
              </p>
              <div className="mt-3 flex gap-2">
                <Input
                  type="password"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  aria-label="Link password"
                  aria-invalid={attempts.failed > 0}
                  aria-describedby="attempt-feedback"
                  placeholder="Password"
                  autoComplete="off"
                  className={cn("h-10 bg-card font-mono", attempts.failed > 0 && "border-destructive")}
                />
                <Button type="submit" className="h-10 font-semibold">Unlock</Button>
              </div>
              <p
                id="attempt-feedback"
                role="status"
                className={cn("mt-2 text-sm", attempts.failed > 0 ? "font-medium text-destructive" : "text-muted-foreground")}
              >
                {attempts.failed > 0
                  ? `Incorrect password. ${left} ${left === 1 ? "attempt" : "attempts"} remaining.`
                  : `${MAX_PASSWORD_ATTEMPTS} attempts allowed before the link locks.`}
              </p>
            </form>
          ) : (
            <div>
              <p className="font-display text-lg font-bold">Files ready to download</p>
              <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto" aria-label="Files in this link">
                {files.map((f) => {
                  const Icon = iconFor(f.file);
                  return (
                    <li key={f.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-md border bg-card px-3 py-1.5">
                      <Icon className="size-4 text-navy-3" aria-hidden="true" />
                      <span className="truncate text-sm">{f.path}</span>
                      <span className="tabular font-mono text-xs text-muted-foreground">{formatBytes(f.file.size)}</span>
                    </li>
                  );
                })}
              </ul>
              <Button type="button" className="mt-3 h-11 w-full font-bold" onClick={onDownload} disabled={full || busy}>
                {full ? <CircleSlash /> : <Download />}
                {full ? "Download limit reached" : busy ? "Download in progress" : `Download all · ${formatBytes(total)}`}
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Sent straight from the sender's browser. Nothing is stored on a server.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Blocked({
  icon: Icon,
  title,
  text,
  danger = false,
}: {
  icon: typeof Clock;
  title: string;
  text: string;
  danger?: boolean;
}) {
  return (
    <div role="alert" className="py-4 text-center">
      <span
        className={cn(
          "mx-auto mb-3 flex size-11 items-center justify-center rounded-full",
          danger ? "bg-destructive-soft text-destructive" : "bg-secondary text-muted-foreground",
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="font-display text-lg font-bold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

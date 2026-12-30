import { useRef, useState, type DragEvent } from "react";
import {
  Eye,
  EyeOff,
  FolderOpen,
  FolderUp,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  UploadCloud,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/format";
import {
  EXPIRY_OPTIONS,
  MAX_DOWNLOADERS,
  MIN_PASSWORD_LENGTH,
  generateLinkId,
  generatePassword,
  passwordStrength,
  type ExpiryKey,
} from "@/lib/share-rules";
import {
  fromDataTransfer,
  fromFileList,
  iconFor,
  kindLabel,
  mergeFiles,
  totalSize,
  type PickedFile,
} from "./files";
import { ShareView, type Share } from "./ShareView";

const STRENGTH_TONE = ["bg-destructive", "bg-destructive", "bg-primary", "bg-success"] as const;

export function TransferPanel() {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [expiry, setExpiry] = useState<ExpiryKey>("24h");
  const [usePassword, setUsePassword] = useState(true);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [share, setShare] = useState<Share | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const add = (picked: PickedFile[]) => setFiles((cur) => mergeFiles(cur, picked));
  const total = totalSize(files);
  const strength = passwordStrength(password);
  const passwordTooShort = usePassword && password.length > 0 && password.length < MIN_PASSWORD_LENGTH;
  const canCreate = files.length > 0 && !passwordTooShort;

  const onDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    add(await fromDataTransfer(e.dataTransfer));
  };

  const createLink = () => {
    if (!canCreate) return;
    const option = EXPIRY_OPTIONS.find((o) => o.key === expiry) ?? EXPIRY_OPTIONS[1];
    const id = generateLinkId();
    setShare({
      id,
      url: `${window.location.origin}/d/${id}`,
      password: usePassword ? password || generatePassword() : null,
      expiresAt: Date.now() + option.ms,
      expiryLabel: option.label,
    });
  };

  const reset = () => {
    setShare(null);
    setFiles([]);
    setPassword("");
    setShowPassword(false);
  };

  if (share) return <ShareView share={share} files={files} onReset={reset} />;

  return (
    <div className="p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Send files</h2>
        <span className="rounded-full border bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
          Free · no account
        </span>
      </div>

      <input
        ref={fileInput}
        type="file"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="file-input"
        onChange={(e) => {
          add(fromFileList(e.target.files));
          e.target.value = "";
        }}
      />
      <input
        ref={folderInput}
        type="file"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        {...{ webkitdirectory: "", directory: "" }}
        onChange={(e) => {
          add(fromFileList(e.target.files));
          e.target.value = "";
        }}
      />

      <div
        onDragEnter={(e) => {
          e.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }}
        onDrop={onDrop}
        className={cn(
          "rounded-xl border-2 border-dashed transition-colors",
          dragging ? "border-primary bg-orange-soft" : "border-input bg-background",
        )}
      >
        {files.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-9 text-center">
            <span
              className={cn(
                "mb-3 flex size-12 items-center justify-center rounded-xl border bg-card transition-colors",
                dragging && "border-primary text-orange-ink",
              )}
            >
              <UploadCloud className="size-6" aria-hidden="true" />
            </span>
            <p className="text-base font-semibold">
              {dragging ? "Drop to add them" : "Drag files or folders here"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Any type, any size. Your files stay on your device. If a direct connection is not possible, small pieces pass through a temporary relay and are deleted within an hour.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button type="button" variant="outline" className="bg-card font-semibold" onClick={() => fileInput.current?.click()}>
                <Plus /> Browse files
              </Button>
              <Button type="button" variant="outline" className="bg-card font-semibold" onClick={() => folderInput.current?.click()}>
                <FolderOpen /> Browse folder
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-3">
            <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-1" aria-label="Selected files">
              {files.map((f) => {
                const Icon = iconFor(f.file);
                return (
                  <li
                    key={f.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-card px-3 py-2"
                  >
                    <span className="flex size-8 items-center justify-center rounded-md bg-secondary text-navy-3">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium" title={f.path}>
                        {f.path}
                      </span>
                      <span className="tabular block font-mono text-xs text-muted-foreground">
                        {formatBytes(f.file.size)} · {kindLabel(f.file)}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles((cur) => cur.filter((x) => x.id !== f.id))}
                      aria-label={`Remove ${f.path}`}
                      className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive-soft hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="tabular text-sm">
                <span className="font-semibold">
                  {files.length} {files.length === 1 ? "file" : "files"}
                </span>
                <span className="text-muted-foreground"> · total </span>
                <span className="font-mono font-semibold">{formatBytes(total)}</span>
              </p>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="sm" onClick={() => fileInput.current?.click()}>
                  <Plus /> Add files
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => folderInput.current?.click()}>
                  <FolderUp /> Add folder
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <p id="expiry-label" className="mb-2 text-sm font-semibold">
            Link expires after
          </p>
          <div role="radiogroup" aria-labelledby="expiry-label" className="grid grid-cols-3 gap-1 rounded-lg bg-secondary p-1">
            {EXPIRY_OPTIONS.map((o) => (
              <button
                key={o.key}
                type="button"
                role="radio"
                aria-checked={expiry === o.key}
                onClick={() => setExpiry(o.key)}
                className={cn(
                  "h-9 rounded-md text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                  expiry === o.key
                    ? "bg-navy text-navy-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2.5">
          <span className="flex min-w-0 items-center gap-2.5 text-sm">
            <Users className="size-4 shrink-0 text-navy-3" aria-hidden="true" />
            <span className="min-w-0">
              <span className="font-semibold">Maximum downloaders</span>
              <span className="block text-xs text-muted-foreground">
                Fixed limit. The link closes after the fifth download.
              </span>
            </span>
          </span>
          <span className="tabular shrink-0 rounded-md bg-navy px-2.5 py-1 font-mono text-sm font-semibold text-navy-foreground">
            Up to {MAX_DOWNLOADERS}
          </span>
        </div>

        <div className="rounded-lg border bg-background px-3 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="use-password" className="flex items-center gap-2.5 text-sm font-semibold">
              <Lock className="size-4 text-navy-3" aria-hidden="true" />
              Password protection
            </Label>
            <Switch id="use-password" checked={usePassword} onCheckedChange={setUsePassword} />
          </div>
          {usePassword && (
            <div className="mt-3">
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Leave empty to generate one"
                    aria-label="Password"
                    aria-describedby="password-hint"
                    autoComplete="new-password"
                    className="h-10 bg-card pr-10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 bg-card font-semibold"
                  onClick={() => {
                    setPassword(generatePassword());
                    setShowPassword(true);
                  }}
                >
                  <RefreshCw /> Generate
                </Button>
              </div>
              <div id="password-hint" className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                {password.length === 0 ? (
                  <span>We'll create a strong password for you.</span>
                ) : (
                  <>
                    <span className="flex gap-1" aria-hidden="true">
                      {[1, 2, 3].map((n) => (
                        <span
                          key={n}
                          className={cn(
                            "h-1 w-7 rounded-full",
                            strength.score >= n ? STRENGTH_TONE[strength.score] : "bg-input",
                          )}
                        />
                      ))}
                    </span>
                    <span className={cn("font-semibold", passwordTooShort && "text-destructive")}>
                      {strength.label}
                    </span>
                    <span>
                      {passwordTooShort
                        ? `Use at least ${MIN_PASSWORD_LENGTH} characters.`
                        : strength.score < 3
                          ? "Add length, numbers or symbols."
                          : "Good to go."}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <Button
          type="button"
          size="lg"
          disabled={!canCreate}
          onClick={createLink}
          className="h-12 w-full text-base font-bold"
        >
          <Link2 className="size-5!" /> Create share link
        </Button>
        {files.length === 0 && (
          <p className="text-center text-xs text-muted-foreground">Add at least one file to create a link.</p>
        )}
      </div>
    </div>
  );
}

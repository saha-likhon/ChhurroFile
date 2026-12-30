import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Download, KeyRound, Link2, ShieldCheck } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteNav } from "@/components/landing/SiteNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/receive")({
  head: () => ({
    meta: [
      { title: "Receive files — free | ChhurroFile" },
      { name: "description", content: "Enter the sender's Link ID (username) and password to connect and download files. No account needed." },
    ],
  }),
  component: ReceivePage,
});

/** Accept a bare Link ID, or a full pasted share link and extract the ID from /d/<id>. */
export function extractLinkId(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    const match = url.pathname.match(/\/d\/([^/?#]+)/);
    if (match) return decodeURIComponent(match[1]);
  } catch {
    // Not a full URL — fall through to the plain-text checks below.
  }
  const pathMatch = value.match(/(?:^|\/)d\/([A-Za-z0-9][A-Za-z0-9_-]*)/);
  if (pathMatch) return pathMatch[1];
  return value.replace(/\s+/g, "").replace(/\/+$/, "");
}

function ReceivePage() {
  const navigate = useNavigate();
  const [linkInput, setLinkInput] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const linkId = useMemo(() => extractLinkId(linkInput), [linkInput]);
  const pastedFullLink = linkInput.trim() !== "" && linkId !== "" && linkId !== linkInput.trim();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,}$/.test(linkId)) {
      setError("Enter the Link ID (username) the sender gave you, or paste the full share link.");
      return;
    }
    setError(null);
    // Hand the password to the download page via sessionStorage only —
    // it never goes in the URL, history, or a server.
    try {
      sessionStorage.setItem(`chhurrofile:receive:${linkId}`, password);
    } catch {
      // Private-mode storage failure: the download page will ask again.
    }
    void navigate({ to: "/d/$id", params: { id: linkId } });
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
        <div className="rounded-3xl border border-border bg-card p-6 shadow-card sm:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Download className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">Receive files — free</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Enter the Link ID (username) and password from the sender, then tap Connect. The sender's tab must stay open until your files have saved. Links still expire and allow up to 5 downloads, exactly as the sender set them.
          </p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="receive-link-id">Username / Link ID</Label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  id="receive-link-id"
                  name="linkId"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Link ID, or paste the full share link"
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  className="h-12 pl-9 text-base"
                />
              </div>
              {pastedFullLink ? (
                <p className="text-xs font-medium text-primary">Link ID detected: {linkId}</p>
              ) : (
                <p className="text-xs text-muted-foreground">You can paste the whole share link — we will pick the Link ID out of it.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="receive-password">Password</Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  id="receive-password"
                  name="password"
                  type="password"
                  autoComplete="off"
                  placeholder="Password from the sender"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 pl-9 text-base"
                />
              </div>
              <p className="text-xs text-muted-foreground">Leave blank only if the sender did not set a password.</p>
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{error}</p>
            )}
            <Button type="submit" size="lg" className="h-12 w-full text-base font-bold">Connect</Button>
          </form>
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            Files travel directly from the sender's device to yours when possible. If a direct connection is not possible, small pieces pass through a temporary relay and are deleted within an hour, and the password is never put in the web address.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

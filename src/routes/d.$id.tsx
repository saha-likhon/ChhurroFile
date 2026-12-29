import { createFileRoute, Link } from "@tanstack/react-router";
import { Unplug } from "lucide-react";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteNav } from "@/components/landing/SiteNav";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/d/$id")({
  head: () => ({
    meta: [
      { title: "Download files — ChhurroFile" },
      { name: "description", content: "Someone shared files with you using ChhurroFile." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Files shared with ChhurroFile" },
      { property: "og:description", content: "Open this link to download files sent directly from the sender's browser." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DownloadPage,
});

function DownloadPage() {
  const { id } = Route.useParams();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteNav />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-card">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <Unplug className="size-6" aria-hidden="true" />
          </span>
          <h1 className="font-display mt-4 text-2xl font-extrabold">The sender isn't connected</h1>
          <p className="mt-2 text-muted-foreground">
            Files are sent straight from the sender's browser, so this link only works while their tab
            is open. Ask them to keep it open, or to create a new link.
          </p>
          <p className="mt-4 truncate font-mono text-xs text-muted-foreground">Link ID: {id}</p>
          <Button asChild className="mt-6 font-bold">
            <Link to="/" hash="send">Send your own files</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

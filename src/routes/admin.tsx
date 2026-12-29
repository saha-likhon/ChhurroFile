import { createFileRoute, Link } from "@tanstack/react-router";
import { LayoutDashboard } from "lucide-react";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteNav } from "@/components/landing/SiteNav";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Dashboard — ChhurroFile" },
      { name: "description", content: "ChhurroFile admin analytics dashboard." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Admin Dashboard — ChhurroFile" },
      { property: "og:description", content: "ChhurroFile admin analytics dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteNav />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-card">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-orange-soft text-orange-ink">
            <LayoutDashboard className="size-6" aria-hidden="true" />
          </span>
          <h1 className="font-display mt-4 text-2xl font-extrabold">Admin Dashboard</h1>
          <p className="mt-2 text-muted-foreground">The analytics dashboard has not been built yet.</p>
          <Button asChild className="mt-6 font-bold">
            <Link to="/">Back to ChhurroFile</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

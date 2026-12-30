import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteNav } from "@/components/landing/SiteNav";
import { TransferPanel } from "@/components/transfer/TransferPanel";

export const Route = createFileRoute("/send")({
  head: () => ({
    meta: [
      { title: "Send files — free | ChhurroFile" },
      { name: "description", content: "Send big files free, no account. Drop your files, get a link with a password, and keep this tab open while they download." },
    ],
  }),
  component: SendPage,
});

function SendPage() {
  return (
    <div className="flex min-h-screen flex-col bg-navy">
      <SiteNav />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
        <h1 className="text-center text-3xl font-extrabold tracking-tight text-navy-foreground sm:text-4xl">Send files — free</h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-relaxed text-navy-muted">
          Drop your files, choose expiry and a password, then share the link — or give the receiver the Link ID (username) and password to enter on the Receive page. Keep this tab open until they have saved the files. Links allow up to 5 downloads.
        </p>
        <div className="mx-auto mt-8 max-w-xl rounded-3xl bg-card p-4 text-card-foreground shadow-card sm:p-6">
          <TransferPanel />
        </div>
        <p className="mt-6 text-center text-sm text-navy-muted">
          Receiving instead? <Link to="/receive" className="font-bold text-navy-foreground underline">Receive files — free</Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}

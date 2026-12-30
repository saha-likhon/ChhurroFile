import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  CloudOff,
  Gift,
  KeyRound,
  Laptop,
  Minus,
  MonitorSmartphone,
  Server,
  UserX,
  Users,
  Waypoints,
  X,
  type LucideIcon,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { TransferPanel } from "@/components/transfer/TransferPanel";

const container = "mx-auto max-w-6xl px-4 sm:px-6";

function Eyebrow({ children }: { children: string }) {
  return (
    <p className="flex items-center gap-2 font-mono text-xs font-semibold tracking-widest text-orange-ink uppercase">
      <span className="h-px w-6 bg-primary" aria-hidden="true" />
      {children}
    </p>
  );
}

export function Hero() {
  return (
    <section className="bg-navy text-navy-foreground">
      <div className="bg-grid-navy">
        <div className={`${container} grid items-start gap-10 py-12 lg:grid-cols-[0.85fr_1fr] lg:gap-14 lg:py-20`}>
          <div className="lg:pt-8">
            <p className="inline-flex items-center gap-2 rounded-full border border-navy-3 bg-navy-2 px-3 py-1 text-xs font-medium text-navy-muted">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              Peer-to-peer file sharing
            </p>
            <h1 className="font-display mt-5 text-[2.6rem] leading-[1.02] font-extrabold sm:text-6xl lg:text-[4.25rem]">
              Send big files.
              <br />
              No account.
              <br />
              <span className="text-primary">No upload wait.</span>
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-navy-muted">
              Drop your files, get a link, and they travel directly from your browser to theirs when possible, or via a short-lived relay if the network blocks a direct connection.
            </p>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
              {["100% free", "No sign-up", "No file library on our servers"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-primary" aria-hidden="true" /> {t}
                </li>
              ))}
            </ul>

            <div className="mt-10 hidden max-w-md rounded-xl border border-navy-3 bg-navy-2/60 p-4 sm:block" aria-hidden="true">
              <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
                <Node icon={Laptop} label="You" />
                <div className="relative h-8">
                  <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-primary" />
                  <span className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border border-navy-3 bg-navy px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-navy-muted">
                    <Server className="size-3" />
                    <span>relay if needed</span>
                  </span>
                </div>
                <Node icon={MonitorSmartphone} label="Up to 5 people" />
              </div>
            </div>
          </div>

          <div id="send" className="rounded-2xl bg-card text-card-foreground shadow-panel ring-1 ring-navy-3">
            <TransferPanel />
          </div>
        </div>
      </div>
    </section>
  );
}

function Node({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="flex size-10 items-center justify-center rounded-lg border border-navy-3 bg-navy">
        <Icon className="size-5 text-navy-foreground" />
      </span>
      <span className="text-xs font-medium text-navy-muted">{label}</span>
    </div>
  );
}

const FACTS = [
  { value: "No", label: "permanent file storage" },
  { value: "5", label: "downloaders per link, maximum" },
  { value: "1h · 24h · 7d", label: "expiry, your choice" },
  { value: "$0", label: "no paid plan, no trial" },
];

export function FactStrip() {
  return (
    <section aria-label="Key facts" className="border-b bg-card">
      <dl className={`${container} grid grid-cols-2 lg:grid-cols-4`}>
        {FACTS.map((f, i) => (
          <div key={f.label} className={`py-6 ${i % 2 === 1 ? "border-l pl-5" : ""} ${i >= 2 ? "border-t lg:border-t-0" : ""} ${i === 2 ? "lg:border-l lg:pl-5" : ""}`}>
            <dd className="tabular font-display text-2xl font-extrabold sm:text-3xl">{f.value}</dd>
            <dt className="mt-1 text-sm text-muted-foreground">{f.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

const STEPS = [
  {
    title: "Drop files",
    text: "Drag in files or whole folders. Your files stay on your device, so the link is ready in a second. If a direct connection is not possible, small pieces pass through a temporary relay and are deleted within an hour.",
  },
  {
    title: "Share link + password",
    text: "Pick when the link expires, set or generate a password, then send both to the people you choose.",
  },
  {
    title: "They download, max 5 people",
    text: "Recipients enter the password and the files stream directly from your open tab. After five downloads the link closes.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className={`${container} py-20`}>
      <Eyebrow>How it works</Eyebrow>
      <h2 className="font-display mt-3 max-w-xl text-3xl font-extrabold sm:text-4xl">
        Three steps. Under a minute.
      </h2>
      <ol className="mt-10 grid gap-6 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative rounded-xl border bg-card p-6 shadow-card">
            <div className="flex items-center gap-3">
              <span className="tabular flex size-10 items-center justify-center rounded-lg bg-navy font-mono text-base font-semibold text-primary">
                0{i + 1}
              </span>
              {i < STEPS.length - 1 && (
                <ArrowRight className="ml-auto hidden size-5 text-input md:block" aria-hidden="true" />
              )}
            </div>
            <h3 className="font-display mt-5 text-xl font-bold">{s.title}</h3>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const BENEFITS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserX, title: "No account", text: "No sign-up form, no email address, no verification. Open the page and send." },
  { icon: CloudOff, title: "Direct first, relay only if needed", text: "Files go directly between browsers when possible. If a direct connection is not possible, small pieces pass through a temporary relay, are deleted within an hour, and we never keep a copy." },
  { icon: Gift, title: "All free", text: "Every feature is free. There is no premium tier, no file-size paywall and no trial clock." },
  { icon: KeyRound, title: "Password + expiry", text: "Each link can carry a password and expires after 1 hour, 24 hours or 7 days. Five wrong passwords lock it." },
  { icon: Users, title: "Up to 5 downloaders", text: "A link works for at most five downloads, so it cannot spread beyond the people you meant it for." },
  { icon: Waypoints, title: "Direct browser-to-browser", text: "We try a direct connection between browsers first. If the network blocks that, a temporary relay carries small pieces, which are deleted within an hour." },
];

export function Why() {
  return (
    <section id="why" className="border-y bg-card">
      <div className={`${container} py-20`}>
        <Eyebrow>Why ChhurroFile</Eyebrow>
        <h2 className="font-display mt-3 max-w-2xl text-3xl font-extrabold sm:text-4xl">
          Built for handing files to a few people, privately.
        </h2>
        <div className="mt-10 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b) => (
            <div key={b.title} className="bg-card p-6">
              <span className="flex size-10 items-center justify-center rounded-lg bg-orange-soft text-orange-ink">
                <b.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="font-display mt-4 text-lg font-bold">{b.title}</h3>
              <p className="mt-1.5 text-[0.95rem] leading-relaxed text-muted-foreground">{b.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

type Cell = { tone: "good" | "bad" | "neutral"; text: string };
const ROWS: { feature: string; us: Cell; them: Cell }[] = [
  { feature: "Account required", us: { tone: "good", text: "No" }, them: { tone: "bad", text: "Usually" } },
  { feature: "Permanent file storage", us: { tone: "good", text: "No — temporary relay only when direct fails" }, them: { tone: "bad", text: "Yes, until deleted" } },
  { feature: "Wait for upload before sharing", us: { tone: "good", text: "No" }, them: { tone: "bad", text: "Yes" } },
  { feature: "Password and expiry", us: { tone: "good", text: "Included" }, them: { tone: "neutral", text: "Often a paid feature" } },
  { feature: "Price", us: { tone: "good", text: "Free" }, them: { tone: "neutral", text: "Free tier with limits" } },
  { feature: "Recipients per link", us: { tone: "neutral", text: "Up to 5" }, them: { tone: "good", text: "Many" } },
  { feature: "Sender must stay online", us: { tone: "neutral", text: "Yes — keep the tab open" }, them: { tone: "good", text: "No" } },
];
const TONE_ICON = { good: Check, bad: X, neutral: Minus } as const;
const TONE_CLS = { good: "text-success", bad: "text-destructive", neutral: "text-muted-foreground" } as const;

function CompareCell({ cell }: { cell: Cell }) {
  const Icon = TONE_ICON[cell.tone];
  return (
    <span className="flex items-start gap-2">
      <Icon className={`mt-0.5 size-4 shrink-0 ${TONE_CLS[cell.tone]}`} aria-hidden="true" />
      <span>{cell.text}</span>
    </span>
  );
}

export function Compare() {
  return (
    <section id="compare" className={`${container} py-20`}>
      <Eyebrow>Honest comparison</Eyebrow>
      <h2 className="font-display mt-3 max-w-2xl text-3xl font-extrabold sm:text-4xl">
        Where it fits, and where it doesn't.
      </h2>
      <div className="mt-8 overflow-x-auto rounded-xl border bg-card shadow-card">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b">
              <th scope="col" className="px-5 py-3.5 font-medium text-muted-foreground"><span className="sr-only">Feature</span></th>
              <th scope="col" className="bg-navy px-5 py-3.5 font-display text-base font-bold text-navy-foreground">
                <span className="flex items-center gap-2"><BadgeCheck className="size-4 text-primary" aria-hidden="true" /> ChhurroFile</span>
              </th>
              <th scope="col" className="px-5 py-3.5 font-display text-base font-bold">Cloud upload links</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.feature} className="border-b last:border-b-0">
                <th scope="row" className="px-5 py-3.5 font-medium">{r.feature}</th>
                <td className="bg-orange-soft/50 px-5 py-3.5 font-medium"><CompareCell cell={r.us} /></td>
                <td className="px-5 py-3.5 text-muted-foreground"><CompareCell cell={r.them} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "Do I need an account?",
    a: "No. Neither you nor the people you send to need an account, an email address or an app. You only need a modern browser.",
  },
  {
    q: "Where are files stored?",
    a: "Your files stay on your device and there is no file library on our servers. When someone downloads, the data goes directly from your browser to theirs when possible; if a direct connection is not possible, small pieces pass through a temporary relay and are deleted within an hour. We never keep a copy.",
  },
  {
    q: "Why do I have to keep the tab open?",
    a: "Because your browser is the source of the files. We do not keep a permanent copy to fall back on, so closing the tab, or letting your computer sleep, stops any transfer in progress and makes the link unreachable until it expires.",
  },
  {
    q: "What happens after the link expires, 5 people download, or 5 wrong passwords are entered?",
    a: "The link stops working in each case. After the expiry time it shows as expired. After the fifth download it closes. After five incorrect passwords it locks permanently, even if the right password is entered later. You can always create a new link.",
  },
  {
    q: "Is it really free?",
    a: "Yes. Because we keep no permanent file storage and use a relay only when a direct connection is not possible, costs stay low. There is no paid plan and no limit you can pay to remove.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="border-t bg-card">
      <div className={`${container} grid gap-10 py-20 lg:grid-cols-[0.8fr_1.2fr]`}>
        <div>
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="font-display mt-3 text-3xl font-extrabold sm:text-4xl">Questions, answered plainly.</h2>
          <p className="mt-4 max-w-sm text-muted-foreground">
            The short version: your files go from you to them directly when possible, with a short-lived relay only when the network blocks a direct connection.
          </p>
        </div>
        <Accordion type="single" collapsible defaultValue="item-0" className="rounded-xl border bg-background px-5">
          {FAQS.map((f, i) => (
            <AccordionItem key={f.q} value={`item-${i}`} className="last:border-b-0">
              <AccordionTrigger className="py-5 text-base font-semibold hover:no-underline">{f.q}</AccordionTrigger>
              <AccordionContent className="pb-5 text-[0.95rem] leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className={`${container} py-16`}>
      <div className="grid items-center gap-6 rounded-2xl bg-navy p-8 text-navy-foreground sm:p-12 md:grid-cols-[1fr_auto]">
        <div>
          <h2 className="font-display text-3xl font-extrabold sm:text-4xl">
            Got something to send? <span className="text-primary">Send it now.</span>
          </h2>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-navy-muted">
            <span className="flex items-center gap-1.5"><Clock className="size-4" aria-hidden="true" /> Link ready in seconds</span>
            <span>No account · Free</span>
          </p>
        </div>
        <Button asChild size="lg" className="h-12 px-7 text-base font-bold">
          <Link to="/" hash="send">Send files — free <ArrowRight /></Link>
        </Button>
      </div>
    </section>
  );
}

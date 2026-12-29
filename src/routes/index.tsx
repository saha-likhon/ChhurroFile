import { createFileRoute } from "@tanstack/react-router";
import { Compare, FactStrip, Faq, FinalCta, Hero, HowItWorks, Why } from "@/components/landing/Sections";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteNav } from "@/components/landing/SiteNav";

const title = "ChhurroFile — Send big files. No account. No upload wait.";
const description =
  "Free browser-to-browser file sharing. No sign-up, files never stored on a server, with password, expiry and up to 5 downloaders per link.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen">
      <SiteNav />
      <main>
        <Hero />
        <FactStrip />
        <HowItWorks />
        <Why />
        <Compare />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}

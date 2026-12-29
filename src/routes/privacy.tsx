import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/landing/LegalPage";

const title = "Privacy — ChhurroFile";
const description = "How ChhurroFile handles your files and data.";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <LegalPage title="Privacy">
      <p>
        ChhurroFile is designed so that your files never reach our servers. They are sent directly
        from the sender&apos;s browser to each recipient&apos;s browser.
      </p>
      <p>The full privacy policy will be published on this page before launch.</p>
    </LegalPage>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/landing/LegalPage";

const title = "Terms — ChhurroFile";
const description = "The terms for using ChhurroFile.";

export const Route = createFileRoute("/terms")({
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
    <LegalPage title="Terms">
      <p>
        ChhurroFile is a free service for sending files directly between browsers. Only share files
        you have the right to share.
      </p>
      <p>The full terms of use will be published on this page before launch.</p>
    </LegalPage>
  );
}

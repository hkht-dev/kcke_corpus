import { createFileRoute } from "@tanstack/react-router";

import { VaniHost } from "../vani/VaniHost";

const TITLE = "Vāṇī Atlas — The Prabhupāda Corpus";
const DESCRIPTION =
  "The complete teachings of Śrīla Prabhupāda — books, lectures, conversations and letters — connected, searchable and visualised.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VaniHost,
});

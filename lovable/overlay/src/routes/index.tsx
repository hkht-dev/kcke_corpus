import { createFileRoute } from "@tanstack/react-router";

import { VaniHost } from "../vani/VaniHost";

// As plain as the root head (see __root.tsx): a visitor learns nothing about what is inside before being let in.
const TITLE = "Vāṇī Atlas";
const DESCRIPTION = "A private library, by invitation.";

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

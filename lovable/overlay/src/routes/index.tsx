import { createFileRoute } from "@tanstack/react-router";

import { VaniHost } from "../vani/VaniHost";

// As plain as the root head (see __root.tsx): a visitor learns nothing about what is inside before being let in.
const TITLE = "Vāṇī Atlas";
const DESCRIPTION = "A private library, by invitation.";

// The home route names its own preview picture: the app icon, which every visitor already receives. Without one the
// host injects the project's latest screenshot, which can show a signed-in page of the library (audit O-03); a link
// preview must say nothing about what is inside (owner's decision, 6 Dec 2026).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/icons/icon-512.png" },
      { property: "og:image:alt", content: TITLE },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:image", content: "/icons/icon-512.png" },
    ],
  }),
  component: VaniHost,
});

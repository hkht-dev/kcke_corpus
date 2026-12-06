import { createFileRoute } from "@tanstack/react-router";

import { VaniHost } from "../vani/VaniHost";
import { pageHeadMeta } from "../vani/public-head";

// As plain as every other page (see __root.tsx and ../vani/public-head.ts): a visitor learns nothing about what is
// inside before being let in. The home route names its own preview picture like every page — the app icon, at an
// absolute address — so the host has nothing to inject (audit O-03).
export const Route = createFileRoute("/")({
  head: () => ({ meta: pageHeadMeta() }),
  component: VaniHost,
});

import { createFileRoute } from "@tanstack/react-router";

import { VaniHost } from "../vani/VaniHost";

// Every page URL that is not "/" (and not a data-proxy route) lands here: the Vāṇī Atlas react-router app
// reads the address bar itself and renders the page (see docs/LOVABLE_DEPLOY.md in kcke_corpus).
export const Route = createFileRoute("/$")({
  component: VaniHost,
});

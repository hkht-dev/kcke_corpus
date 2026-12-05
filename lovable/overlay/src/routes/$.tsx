import { createFileRoute } from "@tanstack/react-router";

import { VaniHost } from "../vani/VaniHost";

// Every page URL that is not "/" (and not a data-proxy route) lands here: the Vāṇī Atlas react-router app
// reads the address bar itself and renders the page. See src/vani/README in kcke_corpus docs/LOVABLE_DEPLOY.md.
export const Route = createFileRoute("/$")({
  component: VaniHost,
});

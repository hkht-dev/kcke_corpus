import { createFileRoute } from "@tanstack/react-router";

import { dataHandlers } from "../../vani/server/data-proxy";

// /pagefind/** is not stored in this project: it is streamed from the data repository (see src/vani/server/data-proxy.ts).
export const Route = createFileRoute("/pagefind/$")({
  server: { handlers: dataHandlers("pagefind") },
});

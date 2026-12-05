import { createFileRoute } from "@tanstack/react-router";

import { dataHandlers } from "../../vani/server/data-proxy";

// /kg/** is not stored in this project: it is streamed from the data repository (see src/vani/server/data-proxy.ts).
export const Route = createFileRoute("/kg/$")({
  server: { handlers: dataHandlers("kg") },
});

import { createFileRoute } from "@tanstack/react-router";

import { sessionHandlers } from "../../../vani/server/access";

// The access pass: an approved, signed-in reader exchanges their login for a short-lived pass that the data proxy
// accepts (see src/vani/server/access.ts). Server only — there is no page here.
export const Route = createFileRoute("/api/access/session")({
  server: { handlers: sessionHandlers() },
});

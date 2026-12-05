/**
 * Host for the Vāṇī Atlas react-router app. Both TanStack routes that serve pages (src/routes/index.tsx and the
 * splat src/routes/$.tsx) render this component.
 *
 *  - The server renders only the splash below (ClientOnly), so no app code runs in the Worker.
 *  - `import.meta.env.SSR` is a build-time constant: in the server build the lazy import is dead code, which keeps
 *    three.js / d3 / the whole app out of the Worker bundle.
 *  - `<div id="root">` is required: kcke_corpus/src/components/Layout.tsx observes #root to keep document.title in step.
 */
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, type ComponentType } from "react";

const VaniApp: ComponentType | null = import.meta.env.SSR ? null : lazy(() => import("./VaniApp"));

function Splash() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        background: "var(--bg, #0a0b14)",
        color: "var(--muted, #b9b5c6)",
        fontFamily: "ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: "Georgia, serif", fontSize: "1.75rem", color: "var(--ink, #f3efe6)" }}>Vāṇī Atlas</div>
        <div style={{ marginTop: "0.5rem", fontSize: "0.875rem" }}>Loading…</div>
      </div>
    </div>
  );
}

export function VaniHost() {
  return (
    <div id="root">
      <ClientOnly fallback={<Splash />}>
        <Suspense fallback={<Splash />}>{VaniApp ? <VaniApp /> : null}</Suspense>
      </ClientOnly>
    </div>
  );
}

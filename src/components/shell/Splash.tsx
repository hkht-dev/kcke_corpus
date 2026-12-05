/**
 * The few pieces that are on screen before the site itself has loaded: the access gate's screens, the splash while
 * the site's code arrives (src/App.tsx) and the error screen at the top of the route tree (components/RouteError).
 * Deliberately light — no animation library, no data hooks — because a visitor who is not signed in downloads only
 * what this file and the gate need. Everything inside the site uses components/ui.tsx.
 */
import { cn } from "@/lib/cn";
import { BrandMark } from "./Brand";

/** The same spinner as `Spinner` in components/ui.tsx (kept identical; this copy carries no animation library). */
export function Spinner({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("relative inline-block size-4 shrink-0", className)}>
      <span className="absolute inset-0 rounded-full border-2 border-line" />
      <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-accent [animation-duration:0.8s]" />
    </span>
  );
}

/** The same spinner line as `<Loading/>` in components/ui.tsx. */
export function LoadingLine({ label = "Loading…", className }: { label?: string; className?: string }) {
  return <div role="status" aria-live="polite" className={cn("flex items-center justify-center gap-2.5 py-16 text-sm text-muted", className)}><Spinner />{label}</div>;
}

/**
 * While the site's code arrives, right after the gate has let the reader in: the same calm splash as the gate's own
 * check ("Checking your access…"), so the reader sees one splash and then the page.
 */
export function SiteSplash() {
  return (
    <div role="status" aria-live="polite" className="grid min-h-dvh place-items-center bg-bg px-4 text-muted">
      <div className="flex flex-col items-center gap-4 text-center">
        <BrandMark className="size-12 rounded-[14px] shadow-e2" />
        <div className="font-display text-2xl font-semibold tracking-tight text-ink">Vāṇī <span className="gradient-text">Atlas</span></div>
        <div className="flex h-5 items-center gap-2 text-sm">
          <Spinner className="size-4" />
          <span className="sr-only">Opening the library…</span>
        </div>
      </div>
    </div>
  );
}

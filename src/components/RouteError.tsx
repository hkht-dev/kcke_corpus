/**
 * Shown when a page throws: keeps the reader oriented and offers a way back.
 * One failure cures itself: a tab that is older than the current release cannot load the next page's code (the files
 * were replaced), so the page is loaded again — once, see features/shell/stale — and the reader lands where they were going.
 *
 * Light on purpose (no components/ui.tsx, no animation library, no menu): `<RouteError standalone/>` is the error
 * element at the top of the route tree (src/App.tsx), next to the access gate, before the site itself has loaded.
 * Inside the site (components/Site.tsx) the same screen is put up by `<RouteBoundary>`.
 */
import { Component, useEffect, useLayoutEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { useLocation, useRouteError } from "react-router-dom";
import { House, RefreshCw } from "lucide-react";
import { usePrefs } from "@/lib/store";
import { isReloading, isStaleChunkError, reloadOnce } from "@/features/shell/stale";
import { BrandMark } from "./shell/Brand";
import { LoadingLine } from "./shell/Splash";
import { applyTheme } from "./shell/theme";

/** Soft observatory backdrop shared by the full-page states (here and in NotFound.tsx). */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute -inset-x-[min(18vw,14rem)] top-0 -z-10 h-[30rem] [mask-image:radial-gradient(ellipse_50%_100%_at_50%_0%,#000_12%,transparent_100%)]">
      <div className="aurora absolute inset-0" />
      <div className="grid-bg absolute inset-0" />
    </div>
  );
}

/** components/ui.tsx `<Page className="relative isolate">`, written out (see the note at the top). */
const PAGE = "relative isolate mx-auto w-full max-w-6xl px-4 py-8 sm:px-6";

/** The error screen for `error`. `standalone`: drawn without the site's header and footer (it themes the page itself). */
export function ErrorScreen({ error, standalone }: { error: unknown; standalone?: boolean }) {
  const err = error as Error | undefined;
  const stale = isStaleChunkError(err);
  const [updating, setUpdating] = useState(isReloading);
  // before the first paint, so the error screen never flashes when the reload is on its way
  useLayoutEffect(() => { if (stale && reloadOnce()) setUpdating(true); }, [stale]);
  // without the layout nobody has applied the reader's theme yet
  useEffect(() => { if (standalone) applyTheme(usePrefs.getState().theme); }, [standalone]);
  // the tab title, as usePageTitle (features/shell/title) writes it; inside the site its title keeper adopts it as this page's own
  const title = `${updating ? "Updating…" : stale ? "The site was updated" : "Something went wrong"} — Vāṇī Atlas`;
  useLayoutEffect(() => { if (document.title !== title) document.title = title; }, [title]);
  const body = updating ? (
    <main className={PAGE}>
      <Backdrop />
      <div className="mx-auto max-w-xl py-20 text-center sm:py-24" data-updating>
        {standalone && <BrandMark className="mx-auto mb-2 size-12 rounded-[14px] shadow-e2" />}
        <LoadingLine label="Updating to the latest version…" />
      </div>
    </main>
  ) : (
    <main className={PAGE}>
      <Backdrop />
      <div className="mx-auto max-w-xl py-20 text-center sm:py-24">
        {standalone && <BrandMark className="mx-auto mb-8 size-12 rounded-[14px] shadow-e2" />}
        <div className="eyebrow">{stale ? "New version available" : "Unexpected error"}</div>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink">{stale ? "The site was updated" : "Something went wrong"}</h1>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-muted">{stale ? "This tab was opened before the update and could not load the page. Reload to get the latest version." : "This page could not be shown."}</p>
        {err?.message && <p className="mx-auto mt-4 max-w-xl break-words rounded-xl border border-line bg-surface px-3 py-2 text-left font-mono text-xs text-faint">{err.message}</p>}
        <div className="mt-7 flex justify-center gap-2.5">
          <button type="button" onClick={() => window.location.reload()} className="btn btn-primary"><RefreshCw aria-hidden className="size-4" />Reload</button>
          <a href="/" className="btn"><House aria-hidden className="size-4" />Go home</a>
        </div>
      </div>
    </main>
  );
  return standalone ? <div className="min-h-dvh bg-bg text-ink">{body}</div> : body;
}

/** As a route's `errorElement`: the error the router caught. */
export function RouteError({ standalone }: { standalone?: boolean }) {
  return <ErrorScreen error={useRouteError()} standalone={standalone} />;
}

/* ------------------------------------------------------------------ boundary inside the site */

interface BoundaryProps { resetKey: string; standalone?: boolean; children: ReactNode }
interface BoundaryState { error: unknown; failed: boolean; at: string }
class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null, failed: false, at: "" };
  static getDerivedStateFromError(error: unknown): Partial<BoundaryState> { return { error, failed: true }; }
  // as with the router's own error elements, the next navigation (a new location key) clears the error
  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): Partial<BoundaryState> | null {
    if (state.at === props.resetKey) return null;
    return state.failed ? { at: props.resetKey, error: null, failed: false } : { at: props.resetKey };
  }
  componentDidCatch(error: unknown, info: ErrorInfo) {
    // the router reports what its error elements catch in the same way
    console.error("Vāṇī Atlas caught the following error during render", error, info.componentStack);
  }
  render() { return this.state.failed ? <ErrorScreen error={this.state.error} standalone={this.props.standalone} /> : this.props.children; }
}

/**
 * The site's routes are matched below the gate (components/Site.tsx), where the router's `errorElement` does not
 * reach: this boundary puts up the same screen in its place, and clears it on the next navigation.
 */
export function RouteBoundary({ standalone, children }: { standalone?: boolean; children: ReactNode }) {
  const { key } = useLocation();
  return <Boundary resetKey={key} standalone={standalone}>{children}</Boundary>;
}

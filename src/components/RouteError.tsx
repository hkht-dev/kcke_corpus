/**
 * Shown when a page throws: keeps the reader oriented and offers a way back.
 * One failure cures itself: a tab that is older than the current release cannot load the next page's code (the files
 * were replaced), so the page is loaded again — once, see features/shell/stale — and the reader lands where they were going.
 * The same failure while the device is offline is not an old tab: the screen says so, and loads the page by itself as
 * soon as the connection is back.
 *
 * Light on purpose (no components/ui.tsx, no animation library, no menu): `<RouteError standalone/>` is the error
 * element at the top of the route tree (src/App.tsx), next to the access gate, before the site itself has loaded.
 * Inside the site (components/Site.tsx) the same screen is put up by `<RouteBoundary>`.
 */
import { Component, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ErrorInfo, type ReactNode } from "react";
import { useLocation, useRouteError } from "react-router-dom";
import { ArrowLeft, House, RefreshCw, RotateCcw } from "lucide-react";
import { usePrefs } from "@/lib/store";
import { resetSiteStorage } from "@/features/me/store";
import { isReloading, isStaleChunkError, reloadOnce } from "@/features/shell/stale";
import { BrandMark } from "./shell/Brand";
import { LoadingLine } from "./shell/Splash";
import { applyTheme } from "./shell/theme";

/** Soft observatory backdrop of the error and updating screens. */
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

/** navigator.onLine, kept current by the browser's online / offline events. */
const onLine = () => typeof navigator === "undefined" || navigator.onLine !== false;
function useOnline(): boolean {
  return useSyncExternalStore((notify) => {
    window.addEventListener("online", notify); window.addEventListener("offline", notify);
    return () => { window.removeEventListener("online", notify); window.removeEventListener("offline", notify); };
  }, onLine, () => true);
}
/** The error's own words, for the "Technical details" line: the site's address is left out of file names. */
const technical = (err: unknown): string => {
  const e = err as { message?: unknown } | null | undefined;
  const text = typeof err === "string" ? err : typeof e?.message === "string" ? e.message : "";
  return typeof window === "undefined" ? text : text.split(window.location.origin).join("");
};

/**
 * The last way out (review finding A7b-08): when a value this site keeps in the browser breaks a page, "Reload" reads it
 * again. After the reader confirms, everything the site keeps here goes except the reading record and the sign-in
 * (features/me/store `resetSiteStorage`), and the page loads afresh. The standalone screen can stand in front of the
 * gate, where a visitor not let in may see it: its question names nothing inside.
 */
function resetAndReload(standalone?: boolean) {
  const ask = standalone
    ? "Reset this site's settings in this browser?\n\nYour sign-in and what you have saved are kept."
    : "Reset this site's settings in this browser?\n\nYour reading time, bookmarks, notes, progress and highlights are kept, and so is your sign-in. The look of the site, the places reached in texts, recent searches, the time lens and other settings are cleared.";
  if (!window.confirm(ask)) return;
  resetSiteStorage();
  window.location.reload();
}

/** The error screen for `error`. `standalone`: drawn without the site's header and footer (it themes the page itself). */
export function ErrorScreen({ error, standalone }: { error: unknown; standalone?: boolean }) {
  const stale = isStaleChunkError(error);
  const online = useOnline();
  // A code file that could not be fetched while the device is offline: no new release behind it, and no reload can
  // help until the connection is back. (Noted once: the screen stays what it is while the connection comes and goes.)
  const [offline] = useState(() => stale && !onLine());
  const [updating, setUpdating] = useState(isReloading);
  const [stillOffline, setStillOffline] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // before the first paint, so the error screen never flashes when the reload is on its way
  useLayoutEffect(() => { if (stale && !offline && reloadOnce()) setUpdating(true); }, [stale, offline]);
  // offline: the connection is back — load the page the address bar shows, now with its code
  useEffect(() => { if (offline && online) { setUpdating(true); window.location.reload(); } }, [offline, online]);
  // without the layout nobody has applied the reader's theme yet
  useEffect(() => { if (standalone) applyTheme(usePrefs.getState().theme); }, [standalone]);
  // the screen replaced the page: say so — focus on its heading is read out, and the next Tab starts here
  useEffect(() => { if (!updating) heading.current?.focus({ preventScroll: true }); }, [updating]);
  // the tab title, as usePageTitle (features/shell/title) writes it; inside the site its title keeper adopts it as this page's own
  const title = `${updating ? "Updating…" : offline ? "You are offline" : stale ? "The site was updated" : "Something went wrong"} — Vāṇī Atlas`;
  useLayoutEffect(() => { if (document.title !== title) document.title = title; }, [title]);
  const canGoBack = !standalone && typeof window !== "undefined" && ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;
  const details = technical(error);

  const words = offline
    ? { eyebrow: "Offline", h1: "This page is not on this device yet", text: "You are offline, and this part of the site has not been opened on this device before. Pages you have already opened still work. This page loads by itself as soon as the connection is back." }
    : stale
      ? { eyebrow: "New version available", h1: "The site was updated", text: "This tab was opened before the update and could not load the page. Reload to get the latest version." }
      : { eyebrow: "Unexpected error", h1: "Something went wrong", text: "This page could not be shown. Reloading often helps; if it does not, start again from the home page." };
  const body = updating ? (
    <main className={PAGE}>
      <Backdrop />
      <div className="mx-auto max-w-xl py-20 text-center sm:py-24" data-updating>
        {standalone && <BrandMark className="mx-auto mb-2 size-12 rounded-[14px] shadow-e2" />}
        <LoadingLine label={offline ? "Back online — loading the page…" : "Updating to the latest version…"} />
      </div>
    </main>
  ) : (
    <main className={PAGE}>
      <Backdrop />
      <div className="mx-auto max-w-xl py-20 text-center sm:py-24" data-error={offline ? "offline" : stale ? "stale" : "error"}>
        {standalone && <BrandMark className="mx-auto mb-8 size-12 rounded-[14px] shadow-e2" />}
        <div className="eyebrow">{words.eyebrow}</div>
        {/* PageHeader's h1 (components/ui.tsx), written out (R3; see the note at the top), with its own focus */}
        <h1 ref={heading} tabIndex={-1} className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance text-ink outline-none sm:text-5xl">{words.h1}</h1>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-muted">{words.text}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          {offline ? (
            <>
              {canGoBack && <button type="button" onClick={() => window.history.back()} className="btn btn-primary"><ArrowLeft aria-hidden className="size-4" />Go back</button>}
              <button type="button" onClick={() => { if (onLine()) { setUpdating(true); window.location.reload(); } else setStillOffline(true); }} className={canGoBack ? "btn" : "btn btn-primary"}>
                <RefreshCw aria-hidden className="size-4" />Try again
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => window.location.reload()} className="btn btn-primary"><RefreshCw aria-hidden className="size-4" />Reload</button>
              <a href="/" className="btn"><House aria-hidden className="size-4" />Go home</a>
              {!stale && <button type="button" onClick={() => resetAndReload(standalone)} className="btn btn-ghost"><RotateCcw aria-hidden className="size-4" />Reset settings</button>}
            </>
          )}
        </div>
        <p role="status" className="mt-3 min-h-5 text-sm text-muted">{offline && stillOffline ? "Still offline. The page will load by itself when the connection is back." : ""}</p>
        {details && (
          <details className="mx-auto mt-6 max-w-xl text-left text-sm text-faint">
            <summary className="cursor-pointer text-center hover:text-muted">Technical details</summary>
            <p className="mt-2 break-words rounded-xl border border-line bg-surface px-3 py-2 font-mono text-xs">{details}</p>
          </details>
        )}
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

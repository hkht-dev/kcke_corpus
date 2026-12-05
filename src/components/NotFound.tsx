import { useEffect, useLayoutEffect, useState } from "react";
import { Link, useLocation, useRouteError } from "react-router-dom";
import { ArrowLeft, BookOpen, Compass, Hammer, House, Mail, MicVocal, RefreshCw, Search } from "lucide-react";
import { usePrefs, useUi } from "@/lib/store";
import { to } from "@/lib/refs";
import { isReloading, isStaleChunkError, reloadOnce } from "@/features/shell/stale";
import { setPageTitle } from "@/features/shell/title";
import { Loading, Page } from "./ui";
import { BrandMark } from "./shell/Brand";
import { applyTheme } from "./shell/theme";

const WAYS = [
  { to: to.library(), label: "Scriptures", icon: BookOpen, cls: "text-verses" },
  { to: to.lectures(), label: "Talks", icon: MicVocal, cls: "text-lectures" },
  { to: to.letters(), label: "Letters", icon: Mail, cls: "text-letters" },
  { to: to.explore(), label: "Explore", icon: Compass, cls: "text-convo" },
] as const;

/** Soft observatory backdrop shared by the full-page states below. */
function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute -inset-x-[min(18vw,14rem)] top-0 -z-10 h-[30rem] [mask-image:radial-gradient(ellipse_50%_100%_at_50%_0%,#000_12%,transparent_100%)]">
      <div className="aurora absolute inset-0" />
      <div className="grid-bg absolute inset-0" />
    </div>
  );
}

export const NotFound = () => {
  const setPalette = useUi((s) => s.setPaletteOpen);
  const { pathname } = useLocation();
  useEffect(() => setPageTitle("Page not found"), [pathname]);
  return (
    <Page className="relative isolate">
      <Backdrop />
      <div className="mx-auto max-w-2xl py-16 text-center sm:py-24">
        <div aria-hidden className="gradient-text font-display text-[7rem] font-semibold leading-none tracking-tighter sm:text-[10rem]">404</div>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">This page is not in the corpus</h1>
        <p className="mx-auto mt-4 max-w-md text-pretty text-muted">
          Nothing lives at <code className="break-all rounded-md border border-line bg-surface px-1.5 py-0.5 text-[0.8125rem] text-ink">{pathname}</code>. The reference may be mistyped, or the page may have moved.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
          <Link to={to.home()} viewTransition className="btn btn-primary"><House aria-hidden className="size-4" />Go home</Link>
          <button type="button" onClick={() => setPalette(true)} className="btn"><Search aria-hidden className="size-4" />Search the corpus <kbd className="kbd ml-1">⌘K</kbd></button>
        </div>
        <div className="divider-ornament mt-12">or start from</div>
        <ul className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {WAYS.map((w) => (
            <li key={w.to}>
              <Link to={w.to} viewTransition className="card card-hover flex flex-col items-center gap-2 px-3 py-4 text-sm font-medium text-ink">
                <w.icon aria-hidden className={`size-5 ${w.cls}`} />{w.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Page>
  );
};

export const ComingUp = ({ name }: { name: string }) => (
  <Page className="relative isolate">
    <Backdrop />
    <div className="mx-auto max-w-xl py-24 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-line bg-surface text-accent shadow-e1"><Hammer aria-hidden className="size-6" /></div>
      <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-ink">{name}</h1>
      <p className="mt-3 text-muted">{name} is being built…</p>
      <Link to={to.home()} viewTransition className="btn btn-ghost mt-6"><ArrowLeft aria-hidden className="size-4" />Back home</Link>
    </div>
  </Page>
);

/**
 * Shown when a page throws: keeps the reader oriented and offers a way back.
 * One failure cures itself: a tab that is older than the current release cannot load the next page's code (the files
 * were replaced), so the page is loaded again — once, see features/shell/stale — and the reader lands where they were going.
 */
export function RouteError({ standalone }: { standalone?: boolean }) {
  const err = useRouteError() as Error | undefined;
  const stale = isStaleChunkError(err);
  const [updating, setUpdating] = useState(isReloading);
  // before the first paint, so the error screen never flashes when the reload is on its way
  useLayoutEffect(() => { if (stale && reloadOnce()) setUpdating(true); }, [stale]);
  // without the layout nobody has applied the reader's theme yet
  useEffect(() => { if (standalone) applyTheme(usePrefs.getState().theme); }, [standalone]);
  useEffect(() => setPageTitle(updating ? "Updating…" : stale ? "The site was updated" : "Something went wrong"), [updating, stale]);
  const body = updating ? (
    <Page className="relative isolate">
      <Backdrop />
      <div className="mx-auto max-w-xl py-20 text-center sm:py-24" data-updating>
        {standalone && <BrandMark className="mx-auto mb-2 size-12 rounded-[14px] shadow-e2" />}
        <Loading label="Updating to the latest version…" />
      </div>
    </Page>
  ) : (
    <Page className="relative isolate">
      <Backdrop />
      <div className="mx-auto max-w-xl py-20 text-center sm:py-24">
        {standalone && <BrandMark className="mx-auto mb-8 size-12 rounded-[14px] shadow-e2" />}
        <div className="eyebrow">{stale ? "New version available" : "Unexpected error"}</div>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink">{stale ? "The site was updated" : "Something went wrong"}</h1>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-muted">{stale ? "This tab was opened before the update and could not load the page. Reload to get the latest version." : "This page could not be shown."}</p>
        {err?.message && <p className="mx-auto mt-4 max-w-xl break-words rounded-xl border border-line bg-surface px-3 py-2 text-left font-mono text-xs text-faint">{err.message}</p>}
        <div className="mt-7 flex justify-center gap-2.5">
          <button type="button" onClick={() => window.location.reload()} className="btn btn-primary"><RefreshCw aria-hidden className="size-4" />Reload</button>
          <a href={to.home()} className="btn"><House aria-hidden className="size-4" />Go home</a>
        </div>
      </div>
    </Page>
  );
  return standalone ? <div className="min-h-dvh bg-bg text-ink">{body}</div> : body;
}

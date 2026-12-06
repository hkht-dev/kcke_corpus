import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, BookOpen, Compass, Hammer, House, Mail, MicVocal, Search } from "lucide-react";
import { useUi } from "@/lib/store";
import { to } from "@/lib/refs";
import { usePageTitle } from "@/features/shell/title";
import { Page } from "./ui";
import { Backdrop } from "./RouteError";
import { ShortcutKey } from "./shell/keys";

// The error screen lives in ./RouteError (light: it is also the top-level error element, next to the access gate).
export { RouteError } from "./RouteError";

const WAYS = [
  { to: to.library(), label: "Scriptures", icon: BookOpen, cls: "text-verses" },
  { to: to.lectures(), label: "Talks", icon: MicVocal, cls: "text-lectures" },
  { to: to.letters(), label: "Letters", icon: Mail, cls: "text-letters" },
  { to: to.explore(), label: "Explore", icon: Compass, cls: "text-muted" },
] as const;

export const NotFound = () => {
  const setPalette = useUi((s) => s.setPaletteOpen);
  const { pathname } = useLocation();
  usePageTitle("Page not found");
  return (
    <Page className="relative isolate">
      <Backdrop />
      <div className="mx-auto max-w-2xl py-16 text-center sm:py-24" data-page="not-found">
        <div aria-hidden className="gradient-text font-display text-[7rem] font-semibold leading-none tracking-tighter sm:text-[10rem]">404</div>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">This page is not in the corpus</h1>
        <p className="mx-auto mt-4 max-w-md text-pretty text-muted">
          Nothing lives at <code className="break-all rounded-md border border-line bg-surface px-1.5 py-0.5 text-[0.8125rem] text-ink">{pathname}</code>. The reference may be mistyped, or the page may have moved.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
          <Link to={to.home()} viewTransition className="btn btn-primary"><House aria-hidden className="size-4" />Go home</Link>
          <button type="button" onClick={() => setPalette(true)} className="btn"><Search aria-hidden className="size-4" />Search the corpus <ShortcutKey className="ml-1 max-sm:hidden" /></button>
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

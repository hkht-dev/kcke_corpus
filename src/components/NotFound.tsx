/**
 * The answer to an address that matches no page of the site. Its heading comes through `PageHeader` (R3; A9d-04), with
 * the eyebrow and heading of `NotFoundState` (components/ui.tsx), the answer an item page gives to an id it does not
 * know. A mistyped reference is offered its nearest page (A10a-22); then the main parts of the library to start from.
 * The error screen is ./RouteError (light: it is also the top-level error element, next to the access gate).
 */
import { useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { BookOpen, Compass, House, Mail, MicVocal, Search } from "lucide-react";
import { openPalette } from "./CommandPalette";
import { to } from "@/lib/refs";
import { usePageTitle } from "@/features/shell/title";
import { parseRef, resolveRef, useRefsFile, type ParsedRef } from "@/features/search/refparse";
import { Button, Page, PageHeader } from "./ui";
import { ShortcutKey } from "./shell/keys";

const WAYS = [
  { to: to.library(), label: "Scriptures", icon: BookOpen, cls: "text-verses" },
  { to: to.lectures(), label: "Talks", icon: MicVocal, cls: "text-lectures" },
  { to: to.letters(), label: "Letters", icon: Mail, cls: "text-letters" },
  { to: to.explore(), label: "Explore", icon: Compass, cls: "text-muted" },
] as const;

/** The address read as a typed reference, by the search's own parser: its last part ("/bg2.13"), the whole of it
 *  ("/sb/1/2/6", "/1975-04-19") or all but its first part ("/read/BG/2/13"). */
/** The address's parts, decoded, as search words ("-" and "_" as spaces; dots kept so a reference stays one). A10a-22 point 2. */
function wordsOf(pathname: string): string {
  return pathname.split("/").filter(Boolean)
    .map((p) => { try { return decodeURIComponent(p); } catch { return p; } }).join(" ").replace(/[-_]+/g, " ");
}

function readAsReference(pathname: string): ParsedRef | null {
  let path = pathname;
  try { path = decodeURIComponent(pathname); } catch { /* keep it as typed */ }
  const parts = path.split("/").filter(Boolean);
  for (const words of [parts.at(-1) ?? "", parts.join(" "), parts.slice(1).join(" ")]) {
    const ref = words ? parseRef(words) : null;
    if (ref) return ref;
  }
  return null;
}

export const NotFound = () => {
  const { pathname } = useLocation();
  usePageTitle("Page not found");
  const ref = useMemo(() => readAsReference(pathname), [pathname]);
  // a verse or chapter is offered only once the list of every verse file has said it exists; a day needs no list
  const refs = useRefsFile(!!ref && ref.type !== "day");
  const meant = ref && (ref.type === "day" || refs.data) ? resolveRef(ref, refs.data) : null;
  return (
    <Page>
      <div data-page="not-found">
        <PageHeader
          eyebrow="Not in the corpus"
          title="Page not found"
          lede={<>Nothing lives at <code className="break-all rounded-md border border-line bg-surface px-1.5 py-0.5 text-[0.8125rem] text-ink">{pathname}</code>. The reference may be mistyped, or the page may have moved.</>}
        />
        <div aria-live="polite">
          {meant && <p className="-mt-3 mb-6 text-pretty text-lg text-ink">Did you mean <Link to={meant.href} viewTransition className="font-medium text-accent underline-offset-4 hover:underline">{meant.label}</Link>?</p>}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button to={to.home()} variant="primary" icon={<House aria-hidden />}>Go home</Button>
          <Button onClick={() => openPalette(wordsOf(pathname))} icon={<Search aria-hidden />}>Search the corpus <ShortcutKey className="ml-1 max-sm:hidden" /></Button>
        </div>
        <div className="divider-ornament mt-12 max-w-2xl">or start from</div>
        <ul className="mt-6 grid max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4">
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

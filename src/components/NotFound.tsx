/**
 * The answer to an address that matches no page of the site: the same one an item page gives to an id it does not
 * know (components/ui.tsx `NotFoundState`, A9a-12), so the h1 comes through `PageHeader` (R3; A9d-04), followed by the
 * main parts of the library to start from. The error screen is ./RouteError (light: it is also the top-level error
 * element, next to the access gate).
 */
import { Link, useLocation } from "react-router-dom";
import { BookOpen, Compass, House, Mail, MicVocal } from "lucide-react";
import { to } from "@/lib/refs";
import { usePageTitle } from "@/features/shell/title";
import { Button, NotFoundState, Page } from "./ui";

const WAYS = [
  { to: to.library(), label: "Scriptures", icon: BookOpen, cls: "text-verses" },
  { to: to.lectures(), label: "Talks", icon: MicVocal, cls: "text-lectures" },
  { to: to.letters(), label: "Letters", icon: Mail, cls: "text-letters" },
  { to: to.explore(), label: "Explore", icon: Compass, cls: "text-muted" },
] as const;

export const NotFound = () => {
  const { pathname } = useLocation();
  usePageTitle("Page not found");
  return (
    <Page>
      <div data-page="not-found">
        <NotFoundState
          thing="Page"
          lede={<>Nothing lives at <code className="break-all rounded-md border border-line bg-surface px-1.5 py-0.5 text-[0.8125rem] text-ink">{pathname}</code>. The reference may be mistyped, or the page may have moved.</>}
        >
          <Button to={to.home()} variant="primary" icon={<House aria-hidden />}>Go home</Button>
        </NotFoundState>
        <div className="divider-ornament mt-12">or start from</div>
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

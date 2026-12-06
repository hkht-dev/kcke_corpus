import { Suspense, useEffect, useState } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { Menu, Search, WifiOff } from "lucide-react";
import { cn } from "@/lib/cn";
import { useLensSteps, usePrefs, useUi } from "@/lib/store";
import { VerseDrawer } from "./VerseDrawer";
import { Loading } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { Tracker, HeaderMe } from "@/features/me/Tracker";
import { SelectionToolbar } from "@/features/highlights/SelectionToolbar";
import { ArriveMark } from "@/features/sem/ArriveMark";
import { Shortcuts } from "@/features/shell/Shortcuts";
import { TimeLensChip } from "@/features/shell/TimeLens";
import { useTabTitle } from "@/features/shell/title";
import { JourneyBar } from "@/features/journeys/JourneyBar";
import { Brand } from "./shell/Brand";
import { MegaNav } from "./shell/MegaNav";
import { DisplayMenu } from "./shell/DisplayMenu";
import { MenuSheet, TabBar } from "./shell/MobileNav";
import { TopProgress } from "./shell/Progress";
import { Footer } from "./shell/Footer";
import { applyTheme } from "./shell/theme";
import { ShortcutKey } from "./shell/keys";
import { useKeepPlace } from "./shell/place";
import { handOver } from "./shell/handover";
import { useChromeAway } from "./shell/away";
import { useOnline } from "./shell/online";
import { followReducedMotion } from "./shell/motion";

/** Said (and shown as a tooltip) while the device is offline. Nothing about what the library holds (CLAUDE.md rule 3). */
const OFFLINE = "Offline — showing what is kept on this device";

// The pages that animate with framer-motion follow the reader's "reduce motion" setting; the library is fetched here only
// for a reader who asked for less motion, not on every page (shell/motion, A9c-09). Started as the site starts.
followReducedMotion();

// The stored theme is applied, and stale-chunk recovery switched on, when the app starts (src/App.tsx): this layout is
// part of the site that loads only once the access gate has let the reader in (components/Site.tsx).

export function Layout() {
  const { theme, readingScale } = usePrefs();
  const setPalette = useUi((s) => s.setPaletteOpen);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const online = useOnline();
  useEffect(() => { const c = document.documentElement.classList; c.remove("light", "sepia", "dark"); c.add(theme); applyTheme(theme); }, [theme]);
  useEffect(() => { document.documentElement.style.setProperty("--reading-scale", String(readingScale)); }, [readingScale]);
  useEffect(() => setOpen(false), [loc.pathname]);
  // The tab title: the page's own if it sets one, else its name in the menu or its heading (features/shell/title).
  useTabTitle(loc.key);
  // Back and Forward return to the row or paragraph that was left, also after a reload (shell/place). Focus moves to a
  // new page's h1, and Back / Forward say the page's name, in features/shell/title (useTabTitle above).
  useKeepPlace();
  // Back undoes a change of the time lens's period, Forward brings it again (lib/store, A3a-19).
  useLensSteps();
  // Phones, reading pages: the header and the tab bar make way while the reader scrolls down (shell/away).
  useChromeAway(loc.pathname);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(true); } };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [setPalette]);
  const search = () => setPalette(true);
  const skip = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.querySelector<HTMLElement>("#content main") ?? document.getElementById("content");
    if (!el) return;
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true }); el.scrollIntoView({ block: "start" });
  };
  return (
    <div className="flex min-h-dvh flex-col bg-bg pb-[var(--tabbar-h)] text-ink">
      <a href="#content" onClick={skip} data-shell="skip"
        className="btn btn-primary sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-3 focus-visible:top-3 focus-visible:z-[90] focus-visible:inline-flex focus-visible:h-10 focus-visible:px-4">
        Skip to content
      </a>
      <TopProgress />
      <header data-shell="header" onClickCapture={handOver}
        className="sticky top-0 z-40 border-b border-[var(--glass-border)] bg-[var(--glass)] backdrop-blur-xl backdrop-saturate-150 [view-transition-name:site-header] max-lg:transition-[translate] max-lg:duration-300 max-lg:ease-[var(--ease)] max-lg:[.chrome-away_&]:-translate-y-full">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-1.5 px-4 sm:gap-3 sm:px-6">
          <Brand compact />
          <MegaNav pathname={loc.pathname} className="ml-3 hidden lg:flex xl:ml-5" />
          <div className={cn("ml-auto flex shrink-0 items-center sm:gap-2", online ? "gap-1.5" : "gap-1 min-[22.5rem]:gap-1.5")}>
            {/* its name is the words it shows, at every width (WCAG 2.5.3 Label in Name, finding A9b-12): where only the icon
                and the key show, "Search or jump" is there for screen readers alone */}
            <button type="button" onClick={search} aria-keyshortcuts="Meta+K Control+K"
              className="group flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-line bg-surface px-[0.5625rem] text-sm text-muted shadow-e1 transition-colors hover:border-line-strong hover:text-ink sm:px-3 lg:h-9 lg:min-w-0 lg:px-[0.5625rem] xl:px-3 min-[87.5rem]:w-60">
              {/* five menu groups share this row: the search control is a wide pill from 1400px, a short one from xl, an icon between lg and xl */}
              <Search aria-hidden className="size-4 shrink-0 transition-colors group-hover:text-accent" />
              <span className="sr-only xl:hidden">Search or jump</span>
              <span className="hidden xl:max-[87.5rem]:inline">Search</span>
              <span className="hidden flex-1 truncate text-left min-[87.5rem]:inline">Search or jump…</span>
              <ShortcutKey className="hidden sm:inline-flex lg:hidden xl:inline-flex" />
            </button>
            <TimeLensChip />
            {/* the account widgets belong to features/me; below lg every header control is a 44 px target */}
            <div className="contents max-lg:[&>a]:h-11 max-lg:[&>a]:min-w-11 max-lg:[&>a]:justify-center"><HeaderMe /></div>
            {/* offline (A9a-19): a sign, not a control; the full sentence is the status line below and the tooltip */}
            {!online && (
              <span aria-hidden title={OFFLINE} data-shell="offline"
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-1.5 text-xs font-medium text-muted min-[23.4375rem]:px-2.5">
                <WifiOff className="size-4 shrink-0 text-accent" />
                <span className="max-[23.4375rem]:hidden">Offline</span>
              </span>
            )}
            {/* theme and reading size: one tap from 360 px up (432 px while the offline sign takes room), the page staying in
                view below the panel; narrower phones have no room for another 44 px control: there it is in the menu sheet */}
            <DisplayMenu className={online ? "max-[22.5rem]:hidden" : "max-[27rem]:hidden"} />
            <button type="button" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
              className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-ink lg:hidden">
              <Menu aria-hidden className="size-4" />
            </button>
          </div>
        </div>
        <p role="status" className="sr-only" data-shell="online-status">{online ? "" : OFFLINE}</p>
      </header>
      {/* relative + overflow-x-clip: nothing inside a page (not even a visually-hidden table) can widen the document, which on
          phones would expand the layout viewport and push the fixed tab bar off screen.
          At least a screen tall below the header, whatever the page shows meanwhile (its code or its data still loading,
          a short page): the footer never stands inside the first screen, so it cannot jump away when the page arrives. */}
      <div id="content" data-above-tabbar className="relative min-h-[calc(100svh-3.5rem)] min-w-0 flex-1 overflow-x-clip"><Suspense fallback={<div className="min-h-dvh"><Loading /></div>}><Outlet /></Suspense></div>
      <Footer onSearch={search} />
      <TabBar pathname={loc.pathname} />
      <MenuSheet open={open} onClose={() => setOpen(false)} pathname={loc.pathname} onSearch={search} />
      <VerseDrawer /><CommandPalette /><Tracker /><SelectionToolbar /><Shortcuts /><ArriveMark />
      {/* display:contents wrapper: lets the bottom-anchored journey bar clear the mobile tab bar (see index.css) */}
      <div data-above-tabbar className="contents"><JourneyBar /></div>
      <ScrollRestoration getKey={(l) => (l.key === "default" ? l.pathname + l.search : l.key)} />
    </div>
  );
}

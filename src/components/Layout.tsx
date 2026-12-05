import { Suspense, useEffect, useState } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { Menu, Search } from "lucide-react";
import { usePrefs, useUi } from "@/lib/store";
import { VerseDrawer } from "./VerseDrawer";
import { Loading } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { Tracker, HeaderMe } from "@/features/me/Tracker";
import { SelectionToolbar } from "@/features/highlights/SelectionToolbar";
import { Shortcuts } from "@/features/shell/Shortcuts";
import { TimeLensChip } from "@/features/shell/TimeLens";
import { recoverFromStaleChunks } from "@/features/shell/stale";
import { useTabTitle } from "@/features/shell/title";
import { JourneyBar } from "@/features/journeys/JourneyBar";
import { Brand } from "./shell/Brand";
import { MegaNav } from "./shell/MegaNav";
import { DisplayMenu } from "./shell/DisplayMenu";
import { MenuSheet, TabBar } from "./shell/MobileNav";
import { TopProgress } from "./shell/Progress";
import { Footer } from "./shell/Footer";
import { applyTheme } from "./shell/theme";

// Apply the stored theme as soon as this module loads, so the first paint is already in the reader's theme.
// (Embed frames theme themselves from their URL and never render this layout.)
if (typeof window !== "undefined" && !/^\/embed\/./.test(window.location.pathname)) applyTheme(usePrefs.getState().theme);

// A tab that is older than the current release reloads itself, once, when a lazily loaded piece is no longer on the server.
recoverFromStaleChunks();

export function Layout() {
  const { theme, readingScale } = usePrefs();
  const setPalette = useUi((s) => s.setPaletteOpen);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { const c = document.documentElement.classList; c.remove("light", "sepia", "dark"); c.add(theme); applyTheme(theme); }, [theme]);
  useEffect(() => { document.documentElement.style.setProperty("--reading-scale", String(readingScale)); }, [readingScale]);
  useEffect(() => setOpen(false), [loc.pathname]);
  // The tab title: the page's own if it sets one, else its name in the menu or its heading (features/shell/title).
  useTabTitle(loc.key);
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
      <header data-shell="header"
        className="sticky top-0 z-40 border-b border-[var(--glass-border)] bg-[var(--glass)] backdrop-blur-xl backdrop-saturate-150 [view-transition-name:site-header]">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-1.5 px-4 sm:gap-3 sm:px-6">
          <Brand compact />
          <MegaNav pathname={loc.pathname} className="ml-3 hidden lg:flex xl:ml-5" />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button type="button" onClick={search} aria-label="Search or jump to anything" aria-keyshortcuts="Meta+K Control+K"
              className="group flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-line bg-surface px-[0.5625rem] text-sm text-muted shadow-e1 transition-colors hover:border-line-strong hover:text-ink sm:px-3 lg:h-9 lg:min-w-0 lg:px-[0.5625rem] xl:px-3 min-[87.5rem]:w-60">
              {/* five menu groups share this row: the search control is a wide pill from 1400px, a short one from xl, an icon between lg and xl */}
              <Search aria-hidden className="size-4 shrink-0 transition-colors group-hover:text-accent" />
              <span className="hidden xl:max-[87.5rem]:inline">Search</span>
              <span className="hidden flex-1 truncate text-left min-[87.5rem]:inline">Search or jump…</span>
              <kbd className="kbd hidden sm:inline-flex lg:hidden xl:inline-flex">⌘K</kbd>
            </button>
            <TimeLensChip />
            {/* the account widgets belong to features/me; below lg every header control is a 44 px target */}
            <div className="contents max-lg:[&>a]:h-11 max-lg:[&>a]:min-w-11 max-lg:[&>a]:justify-center"><HeaderMe /></div>
            <DisplayMenu className="hidden sm:block" />
            <button type="button" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
              className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-ink lg:hidden">
              <Menu aria-hidden className="size-4" />
            </button>
          </div>
        </div>
      </header>
      {/* relative + overflow-x-clip: nothing inside a page (not even a visually-hidden table) can widen the document, which on
          phones would expand the layout viewport and push the fixed tab bar off screen */}
      <div id="content" data-above-tabbar className="relative min-w-0 flex-1 overflow-x-clip"><Suspense fallback={<Loading />}><Outlet /></Suspense></div>
      <Footer onSearch={search} />
      <TabBar pathname={loc.pathname} />
      <MenuSheet open={open} onClose={() => setOpen(false)} pathname={loc.pathname} onSearch={search} />
      <VerseDrawer /><CommandPalette /><Tracker /><SelectionToolbar /><Shortcuts />
      {/* display:contents wrapper: lets the bottom-anchored journey bar clear the mobile tab bar (see index.css) */}
      <div data-above-tabbar className="contents"><JourneyBar /></div>
      <ScrollRestoration getKey={(l) => (l.key === "default" ? l.pathname + l.search : l.key)} />
    </div>
  );
}

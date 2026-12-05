import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { Menu, Moon, Search, Sun, X, BookOpen } from "lucide-react";
import { usePrefs, useUi, type Theme } from "@/lib/store";
import { cn } from "@/lib/cn";
import { VerseDrawer } from "./VerseDrawer";
import { Loading } from "./ui";
import { CommandPalette } from "./CommandPalette";
import { Tracker, HeaderMe } from "@/features/me/Tracker";
import { SelectionToolbar } from "@/features/highlights/SelectionToolbar";
import { Shortcuts } from "@/features/shell/Shortcuts";
import { TimeLensChip } from "@/features/shell/TimeLens";
import { JourneyBar } from "@/features/journeys/JourneyBar";

const NAV: { to: string; label: string }[] = [
  { to: "/read", label: "Scriptures" }, { to: "/books", label: "Books" }, { to: "/lectures", label: "Talks" }, { to: "/qa", label: "Q&A" },
  { to: "/letters", label: "Letters" }, { to: "/timeline", label: "Timeline" }, { to: "/globe", label: "Globe" },
  { to: "/dictionary", label: "Sanskrit" }, { to: "/journeys", label: "Journeys" }, { to: "/explore", label: "Explore" },
];
const FOOT: { to: string; label: string }[] = [
  { to: "/today", label: "On this day" }, { to: "/people", label: "People" }, { to: "/slokas", label: "Śloka index" },
  { to: "/whats-new", label: "What's new" }, { to: "/source", label: "Source files" }, { to: "/open-data", label: "Open data" }, { to: "/about", label: "About" },
];
const THEMES: Theme[] = ["light", "sepia", "dark"];

export function Layout() {
  const { theme, setTheme, readingScale } = usePrefs();
  const setPalette = useUi((s) => s.setPaletteOpen);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { const c = document.documentElement.classList; c.remove("light", "sepia", "dark"); c.add(theme); }, [theme]);
  useEffect(() => { document.documentElement.style.setProperty("--reading-scale", String(readingScale)); }, [readingScale]);
  useEffect(() => setOpen(false), [loc.pathname]);
  // Browser tab title follows the page heading, so every page gets a meaningful title (and "Continue reading" a label).
  useEffect(() => {
    const SITE = "Vāṇī Atlas"; let raf = 0;
    const apply = () => {
      const h = document.querySelector("main h1")?.textContent?.trim();
      const t = h && h !== SITE ? `${h.slice(0, 90)} · ${SITE}` : `${SITE} — The Prabhupāda Corpus`;
      if (document.title !== t) document.title = t;
    };
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(apply); });
    mo.observe(document.getElementById("root")!, { childList: true, subtree: true, characterData: true });
    apply();
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(true); } };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [setPalette]);
  const link = ({ isActive }: { isActive: boolean }) => cn("rounded-full px-3 py-1.5 text-sm transition-colors", isActive ? "bg-accent-soft text-accent" : "text-muted hover:text-ink");
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
            <span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-ink"><BookOpen className="size-4" /></span>
            <span>Vāṇī Atlas</span>
          </Link>
          <nav className="ml-4 hidden items-center gap-0.5 xl:flex">{NAV.map((n) => <NavLink key={n.to} to={n.to} className={link}>{n.label}</NavLink>)}</nav>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setPalette(true)} className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:text-ink">
              <Search className="size-4" /><span className="hidden sm:inline">Search or jump… </span><kbd className="hidden rounded border border-line px-1.5 text-[10px] sm:inline">⌘K</kbd>
            </button>
            <TimeLensChip />
            <HeaderMe />
            <button aria-label="Change theme" onClick={() => setTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length])} className="grid size-9 place-items-center rounded-full border border-line bg-surface text-muted hover:text-ink">
              {theme === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </button>
            <button aria-label="Menu" onClick={() => setOpen(!open)} className="grid size-9 place-items-center rounded-full border border-line bg-surface text-muted xl:hidden">{open ? <X className="size-4" /> : <Menu className="size-4" />}</button>
          </div>
        </div>
        {open && <nav className="grid grid-cols-2 gap-1 border-t border-line p-3 xl:hidden">{[...NAV, ...FOOT].map((n) => <NavLink key={n.to} to={n.to} className={link}>{n.label}</NavLink>)}</nav>}
      </header>
      <div className="flex-1"><Suspense fallback={<Loading />}><Outlet /></Suspense></div>
      <footer className="mt-16 border-t border-line">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-8 text-sm text-muted sm:px-6">
          <span className="font-display text-ink">Vāṇī Atlas</span>
          {FOOT.map((n) => <Link key={n.to} to={n.to} className="hover:text-accent">{n.label}</Link>)}
          <span className="ml-auto text-xs text-faint">Texts © The Bhaktivedanta Book Trust International, Inc. Source files are shown unaltered.</span>
        </div>
      </footer>
      <VerseDrawer /><CommandPalette /><Tracker /><SelectionToolbar /><Shortcuts /><JourneyBar /><ScrollRestoration />
    </div>
  );
}

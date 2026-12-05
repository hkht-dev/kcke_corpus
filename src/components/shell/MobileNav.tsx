import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Sheet } from "@/components/ui";
import { Brand } from "./Brand";
import { ReadingSize, ThemeSwitch } from "./DisplayMenu";
import { NAV_GROUPS, TABS, TONE, activeNav } from "./nav";

/** Bottom tab bar (below lg): the five places a reader goes most. */
export function TabBar({ pathname }: { pathname: string }) {
  const reduce = useReducedMotion();
  return (
    <nav data-shell="tabbar" aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--glass-border)] bg-[color-mix(in_oklab,var(--bg)_86%,transparent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 [view-transition-name:site-tabbar] lg:hidden">
      <ul className="mx-auto grid h-[3.75rem] max-w-lg grid-cols-5">
        {TABS.map((t) => {
          const on = t.match(pathname);
          return (
            <li key={t.to}>
              <Link to={t.to} viewTransition aria-current={on ? "page" : undefined}
                className={cn("relative flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium tracking-wide transition-colors -outline-offset-2", on ? "text-accent" : "text-muted active:text-ink")}>
                {on && <motion.span layoutId="tab-here" transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 38 }}
                  className="absolute top-0 h-0.5 w-9 rounded-full bg-[image:var(--grad-accent)] shadow-[0_0_12px_var(--accent)]" />}
                <t.icon aria-hidden className="size-[1.375rem]" strokeWidth={on ? 2.1 : 1.75} />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Full-screen menu (below lg): the whole site map, search, and display settings. */
export function MenuSheet({ open, onClose, pathname, onSearch }: { open: boolean; onClose: () => void; pathname: string; onSearch: () => void }) {
  const current = activeNav(pathname);
  return (
    <Sheet open={open} onClose={onClose} side="full" aria-label="Site menu" hideClose className="bg-bg" bodyClassName="p-0">
      <div className="aurora relative min-h-full">
        <div aria-hidden className="grid-bg grid-fade pointer-events-none absolute inset-x-0 top-0 -z-10 h-96" />
        <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-[var(--glass-border)] bg-[var(--glass)] px-4 backdrop-blur-xl sm:px-6">
          <span onClick={onClose}><Brand /></span>
          <button type="button" data-autofocus onClick={onClose} aria-label="Close menu" className="grid size-9 place-items-center rounded-full border border-line bg-surface text-muted hover:text-ink"><X aria-hidden className="size-4" /></button>
        </div>
        <div className="mx-auto max-w-2xl px-4 pb-10 pt-5 sm:px-6">
          <button type="button" onClick={() => { onClose(); onSearch(); }}
            className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5 text-left text-muted shadow-e1 transition-colors hover:border-line-strong">
            <Search aria-hidden className="size-5 shrink-0 text-accent" />
            <span className="flex-1 truncate">Search, or jump to “Bg. 2.13”…</span>
          </button>
          {NAV_GROUPS.map((g) => (
            <section key={g.id} aria-labelledby={`menu-${g.id}`} className="mt-7">
              <h2 id={`menu-${g.id}`} className="eyebrow px-1">{g.label}</h2>
              <ul className="mt-2.5 grid grid-cols-2 gap-2">
                {g.items.map((it) => {
                  const on = current === it.to;
                  return (
                    <li key={it.to}>
                      <Link to={it.to} viewTransition onClick={onClose} aria-current={on ? "page" : undefined}
                        className={cn("flex h-full items-center gap-2.5 rounded-2xl border p-2.5 text-sm font-medium transition-colors",
                          on ? "border-accent/50 bg-accent-soft/70 text-ink" : "border-line bg-surface text-ink active:bg-raised")}>
                        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl ring-1 ring-inset", TONE[it.tone].tile)}><it.icon aria-hidden className="size-[1.125rem]" /></span>
                        <span className="min-w-0 leading-tight">{it.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <section aria-labelledby="menu-display" className="mt-8 rounded-3xl border border-line bg-surface p-4 shadow-e1">
            <h2 id="menu-display" className="eyebrow">Theme</h2>
            <ThemeSwitch className="mt-2.5" />
            <h2 className="eyebrow mt-5">Reading size</h2>
            <ReadingSize className="mt-2.5" />
          </section>
          <p className="mt-8 px-1 text-xs leading-relaxed text-faint">Texts © The Bhaktivedanta Book Trust International, Inc. Source files are shown unaltered.</p>
        </div>
      </div>
    </Sheet>
  );
}

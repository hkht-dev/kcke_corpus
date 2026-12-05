import { Link } from "react-router-dom";
import { ArrowUp, Search, Sparkles } from "lucide-react";
import { Brand } from "./Brand";
import { NAV_GROUPS, noteText } from "./nav";

export function Footer({ onSearch }: { onSearch: () => void }) {
  return (
    <footer data-shell="footer" className="relative mt-16 border-t border-line bg-surface/40">
      <div aria-hidden className="grid-bg grid-fade pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-[1400px] px-4 pb-8 pt-10 sm:px-6 sm:pt-14">
        <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,3.3fr)] xl:gap-14">
          <div>
            <Brand />
            <p className="mt-4 max-w-sm font-serif text-[0.9375rem] leading-relaxed text-muted">
              The complete teachings of Śrīla Prabhupāda — books, lectures, conversations and letters — connected, searchable and visualised.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button type="button" onClick={onSearch} className="btn btn-sm"><Search aria-hidden className="size-3.5" />Search <kbd className="kbd ml-0.5">⌘K</kbd></button>
              <Link to="/whats-new" viewTransition className="btn btn-ghost btn-sm"><Sparkles aria-hidden className="size-3.5 text-accent" />What's new</Link>
            </div>
          </div>
          <nav aria-label="Sitemap" className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-3 lg:grid-cols-5">
            {NAV_GROUPS.map((g) => (
              <div key={g.id}>
                <h2 className="eyebrow flex items-center gap-1.5">
                  {g.label}
                  {g.note && <span aria-hidden className="rounded-[5px] border border-line-strong px-1 text-[0.5625rem] leading-[0.9375rem] tracking-[0.06em] text-muted">{g.note.tag}</span>}
                </h2>
                <ul className="mt-3.5 space-y-2.5">
                  {g.items.map((it) => (
                    <li key={it.to}>
                      <Link to={it.to} viewTransition className="text-sm text-muted underline-offset-4 transition-colors hover:text-accent hover:underline">{it.label}</Link>
                      {it.children && (
                        <ul aria-label={it.label} className="mt-2 space-y-1.5 border-l border-line pl-3">
                          {it.children.map((c) => (
                            <li key={c.to}>
                              <Link to={c.to} viewTransition className="text-[0.8125rem] text-faint underline-offset-4 transition-colors hover:text-accent hover:underline">{c.label}</Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
                {g.note && (
                  <p role="note" aria-label={noteText(g.note)} className="mt-4 flex items-start gap-1.5 text-[0.6875rem] leading-4 text-faint">
                    <Sparkles aria-hidden className="mt-0.5 size-3 shrink-0 text-accent" />
                    <span><span className="block font-medium text-muted">{g.note.title}</span><span className="block first-letter:uppercase">{g.note.detail}</span></span>
                  </p>
                )}
              </div>
            ))}
          </nav>
        </div>
        <div className="divider-ornament mt-12" />
        <div className="mt-6 flex flex-col items-start justify-between gap-4 text-xs text-faint sm:flex-row sm:items-center">
          <p className="max-w-3xl leading-relaxed">Texts © The Bhaktivedanta Book Trust International, Inc. Source files are shown unaltered.</p>
          <div className="flex shrink-0 items-center gap-4">
            <Link to="/source" viewTransition className="transition-colors hover:text-accent">Source files</Link>
            <Link to="/about" viewTransition className="transition-colors hover:text-accent">About</Link>
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="inline-flex items-center gap-1 transition-colors hover:text-accent">
              <ArrowUp aria-hidden className="size-3.5" />Top
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

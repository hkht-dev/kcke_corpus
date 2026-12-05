/* /read/:book — table of contents with a citation heat map. */
import { useMemo } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Flame } from "lucide-react";
import { useVerseToc } from "@/lib/data";
import { BOOK_TITLES, to } from "@/lib/refs";
import { ErrorState, Loading, Page, PageHeader, Stat, compact, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { Eyebrow, HeatBar } from "./bits";
import { heat, heatBg, loadPositions, readMinutes, useDocTitle } from "./lib";

export default function BookToc() {
  const { book = "" } = useParams();
  const q = useVerseToc(book);
  const [sp, setSp] = useSearchParams();
  const toc = q.data;
  const title = toc?.title || BOOK_TITLES[book] || book;
  useDocTitle(title);
  const saved = useMemo(() => loadPositions(), []);
  const all = useMemo(() => (toc?.groups ?? []).flatMap((g) => g.divisions), [toc]);
  const max = useMemo(() => Math.max(0, ...all.map((d) => d.cites)), [all]);
  const totals = useMemo(() => all.reduce((s, d) => ({ v: s.v + d.count, w: s.w + d.words, c: s.c + d.cites }), { v: 0, w: 0, c: 0 }), [all]);

  if (q.isLoading) return <Page><Loading /></Page>;
  if (q.error || !toc) {
    return <Page><PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: title }]} title={title} /><ErrorState error={q.error ?? "No table of contents"} /></Page>;
  }
  if (all.length === 1) return <Navigate replace to={to.chapter(all[0].key)} />;

  const groups = toc.groups;
  const tabbed = groups.length > 1;
  const lastRead = Object.entries(saved).filter(([k]) => all.some((d) => d.key === k)).sort((a, b) => b[1].t - a[1].t)[0]?.[0];
  const gKey = sp.get("g") ?? groups.find((g) => g.divisions.some((d) => d.key === lastRead))?.key ?? groups[0]?.key;
  const group = groups.find((g) => g.key === gKey) ?? groups[0];
  const gMax = Math.max(0, ...(group?.divisions ?? []).map((d) => d.cites));

  return (
    <Page>
      <PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: title }]} eyebrow="Table of contents" title={title} />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={tabbed ? (book === "SB" ? "Cantos" : "Līlās") : "Chapters"} value={nf(tabbed ? groups.length : all.length)} sub={tabbed ? `${nf(all.length)} chapters` : undefined} />
        <Stat label="Verses" value={nf(totals.v)} />
        <Stat label="Words" value={compact(totals.w)} sub={`≈ ${nf(Math.round(readMinutes(totals.w) / 60))} hours of reading`} />
        <Stat label="Citations" value={nf(totals.c)} sub="in talks, letters, books and purports" />
      </div>

      {/* Whole-book heat map: one cell per chapter */}
      {all.length > 6 && max > 0 && (
        <section aria-label="Citation heat map" className="card mb-8 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <Eyebrow>Most cited chapters — each cell is a chapter</Eyebrow>
            <div className="flex items-center gap-2 text-[11px] text-faint">rarely<span className="h-2 w-24 rounded-full" style={{ background: `linear-gradient(90deg, ${heatBg(0.12)}, var(--c-verses))` }} />most cited</div>
          </div>
          <div className={cn("flex flex-wrap gap-y-2", tabbed ? "gap-x-4" : "gap-x-0")}>
            {groups.map((g) => (
              <div key={g.key} className="flex min-w-0 flex-col gap-1">
                {tabbed && <button type="button" onClick={() => setSp({ g: g.key }, { replace: true })} className={cn("w-fit text-[10px] uppercase tracking-wider", g.key === group?.key ? "text-accent" : "text-faint hover:text-ink")}>{g.label}</button>}
                <div className="flex flex-wrap gap-[3px]">
                  {g.divisions.map((d) => (
                    <Link key={d.key} to={to.chapter(d.key)} title={`${tabbed ? `${g.label} · ` : ""}Chapter ${d.chapter}${d.title ? ` — ${d.title}` : ""} · ${nf(d.cites)} citations`}
                      aria-label={`${g.label} chapter ${d.chapter}, ${d.cites} citations`}
                      className="size-4 rounded-[4px] border border-line/70 transition-transform hover:scale-125 hover:border-accent focus-visible:outline-2 focus-visible:outline-accent sm:size-[18px]" style={{ background: heatBg(heat(d.cites, max)) }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tabbed && (
        <div role="tablist" aria-label={book === "SB" ? "Cantos" : "Līlās"} className="sticky top-14 z-20 -mx-4 mb-5 flex gap-1.5 overflow-x-auto border-b border-line bg-bg/90 px-4 py-2.5 backdrop-blur scrollbar-thin sm:-mx-6 sm:px-6">
          {groups.map((g) => (
            <button key={g.key} role="tab" type="button" aria-selected={g.key === group?.key} onClick={() => setSp({ g: g.key }, { replace: true })}
              className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-sm transition-colors", g.key === group?.key ? "bg-accent text-accent-ink" : "border border-line bg-surface text-muted hover:text-ink")}>
              {g.label}<span className={cn("ml-1.5 text-xs tabular-nums", g.key === group?.key ? "opacity-70" : "text-faint")}>{g.divisions.length}</span>
            </button>
          ))}
        </div>
      )}

      {group && (
        <motion.ol key={group.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} role={tabbed ? "tabpanel" : undefined} className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {group.divisions.map((d) => {
            const pos = saved[d.key];
            const top = gMax > 0 && d.cites === gMax;
            return (
              <li key={d.key}>
                <Link to={pos ? `${to.chapter(d.key)}#v-${pos.id}` : to.chapter(d.key)} className="card group flex h-full items-start gap-4 p-4 transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-raised font-display text-lg font-semibold tabular-nums text-accent transition-colors group-hover:bg-accent-soft">{d.chapter}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-medium leading-snug text-ink">{d.title || `Chapter ${d.chapter}`}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="tabular-nums">{nf(d.count)} {d.count === 1 ? "text" : "texts"}</span>
                      <span className="tabular-nums">{readMinutes(d.words)} min</span>
                      {top && <span className="inline-flex items-center gap-1 text-accent"><Flame className="size-3" />Most cited</span>}
                      {pos && <span className="rounded-full bg-accent-soft px-1.5 text-accent">Resume {pos.label}</span>}
                    </span>
                    <span className="mt-2.5 flex items-center gap-2.5" title={`${nf(d.cites)} citations of this chapter's verses elsewhere in the corpus`}>
                      <HeatBar value={heat(d.cites, max)} className="flex-1" />
                      <span className="w-20 shrink-0 text-right text-[11px] tabular-nums text-faint">{nf(d.cites)} cited</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </motion.ol>
      )}
    </Page>
  );
}

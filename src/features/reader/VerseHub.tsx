/* "Where this verse is discussed" — every talk, letter, book chapter and purport that cites a verse. */
import { useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookText, Columns3, Eye, Mail, Mic, ScrollText, X } from "lucide-react";
import { useBooks, useLectureMap, useLectures, useLetterMap, useLetters, useXref } from "@/lib/data";
import type { LectureStub, LetterStub } from "@/lib/types";
import { catLabel, fmtDate, to, verseLabel } from "@/lib/refs";
import { useUi } from "@/lib/store";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { btn, Eyebrow } from "./bits";

type Tab = "L" | "T" | "B" | "V";
const TABS: { k: Tab; label: string; icon: typeof Mic; color: string; dot: string }[] = [
  { k: "L", label: "Talks", icon: Mic, color: "text-lectures", dot: "bg-lectures" },
  { k: "T", label: "Letters", icon: Mail, color: "text-letters", dot: "bg-letters" },
  { k: "B", label: "Books", icon: BookText, color: "text-books", dot: "bg-books" },
  { k: "V", label: "Purports", icon: ScrollText, color: "text-verses", dot: "bg-verses" },
];
const PAGE = 40;
const yearOf = (d: string | null | undefined) => (d ? d.slice(0, 4) : null);
const plural = (n: number, one: string, many = `${one}s`) => `${nf(n)} ${n === 1 ? one : many}`;

/** `cited`: how often the citation index counts this verse — only used to size the placeholder while the list loads. */
export function VerseHub({ id, cited = 0 }: { id: string; cited?: number }) {
  const x = useXref(id);
  const lm = useLectureMap(), tm = useLetterMap(), books = useBooks();
  const lectureList = useLectures(), letterList = useLetters();      // the lists the two maps are built from (for their error state)
  const uid = useId();
  const openVerse = useUi((s) => s.openVerse);
  const [tab, setTab] = useState<Tab | null>(null);
  const [year, setYear] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const g = useMemo(() => {
    const talks = new Map<string, number[]>(); const letters = new Set<string>(); const chapters = new Set<string>(); const purports = new Set<string>();
    for (const [k, src, seg] of x.data ?? []) {
      if (k === "L") { const a = talks.get(src) ?? []; if (seg != null && !a.includes(seg)) a.push(seg); talks.set(src, a); }
      else if (k === "T") letters.add(src);
      else if (k === "B") chapters.add(src);
      else if (k === "V" && src !== id) purports.add(src);
    }
    return { talks, letters, chapters, purports };
  }, [x.data, id]);

  const talks = useMemo(() => [...g.talks].map(([lid, segs]) => ({ id: lid, segs: segs.sort((a, b) => a - b), stub: lm.data?.get(lid) as LectureStub | undefined }))
    .sort((a, b) => (a.stub?.d ?? "9999").localeCompare(b.stub?.d ?? "9999") || a.id.localeCompare(b.id)), [g.talks, lm.data]);
  const letters = useMemo(() => [...g.letters].map((tid) => ({ id: tid, stub: tm.data?.get(tid) as LetterStub | undefined }))
    .sort((a, b) => (a.stub?.d ?? "9999").localeCompare(b.stub?.d ?? "9999") || a.id.localeCompare(b.id)), [g.letters, tm.data]);
  const chapterMap = useMemo(() => {
    const m = new Map<string, { code: string; book: string; title: string; n: number | null }>();
    for (const b of books.data ?? []) for (const c of b.chapters) m.set(c.id, { code: b.code, book: b.title, title: c.title, n: c.n });
    return m;
  }, [books.data]);
  const chapters = useMemo(() => [...g.chapters].sort().map((stem) => ({ stem, meta: chapterMap.get(stem) })), [g.chapters, chapterMap]);
  const purports = useMemo(() => [...g.purports].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [g.purports]);

  const byYear = useMemo(() => {
    const m = new Map<string, { L: number; T: number }>();
    for (const t of talks) { const y = yearOf(t.stub?.d); if (y) { const o = m.get(y) ?? { L: 0, T: 0 }; o.L++; m.set(y, o); } }
    for (const t of letters) { const y = yearOf(t.stub?.d); if (y) { const o = m.get(y) ?? { L: 0, T: 0 }; o.T++; m.set(y, o); } }
    if (!m.size) return [];
    const ys = [...m.keys()].map(Number); const lo = Math.min(...ys), hi = Math.max(...ys);
    return Array.from({ length: hi - lo + 1 }, (_, i) => { const y = String(lo + i); return { y, ...(m.get(y) ?? { L: 0, T: 0 }) }; });
  }, [talks, letters]);
  const maxYear = Math.max(1, ...byYear.map((d) => d.L + d.T));
  const undated = talks.filter((t) => t.stub && !t.stub.d).length + letters.filter((t) => t.stub && !t.stub.d).length;
  /* which bars carry their year underneath: all of them up to 14 bars; on a longer span the two ends and every fifth year */
  const labelled = (i: number) => byYear.length <= 14 || i === 0 || i === byYear.length - 1 || (Number(byYear[i].y) % 5 === 0 && i >= 3 && i <= byYear.length - 4);

  const counts: Record<Tab, number> = { L: talks.length, T: letters.length, B: chapters.length, V: purports.length };
  const total = counts.L + counts.T + counts.B + counts.V;
  const passages = talks.reduce((n, t) => n + Math.max(1, t.segs.length), 0);      // a talk can cite the verse in several of its passages
  /* The list needs the titles and dates of what it lists: wait for them rather than show bare file names first. */
  const waiting = x.isLoading
    || (g.talks.size > 0 && !lm.data && !lectureList.isError)
    || (g.letters.size > 0 && !tm.data && !letterList.isError)
    || (g.chapters.size > 0 && !books.data && !books.isError);
  const cur: Tab = tab && counts[tab] ? tab : (TABS.find((t) => counts[t.k])?.k ?? "L");
  const pick = (t: Tab) => { setTab(t); setLimit(PAGE); };
  const inYear = <S extends { d: string | null }>(s: S | undefined) => !year || yearOf(s?.d) === year;
  const fTalks = talks.filter((t) => inYear(t.stub)), fLetters = letters.filter((t) => inYear(t.stub));
  const shown = cur === "L" ? fTalks.length : cur === "T" ? fLetters.length : cur === "B" ? chapters.length : purports.length;
  const filtered: Partial<Record<Tab, number>> = year ? { L: fTalks.length, T: fLetters.length } : {};
  const yearNow = year ? byYear.find((d) => d.y === year) : undefined;
  const yearText = (d: { y: string; L: number; T: number }) => `${d.y}: ${plural(d.L, "talk")}, ${plural(d.T, "letter")}`;

  return (
    <section aria-labelledby="hub-title" className="mt-16">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow className="text-accent">Verse hub</Eyebrow>
          <h2 id="hub-title" className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Where this verse is discussed</h2>
          {!waiting && total > 0 && (
            <p className="mt-1 text-sm text-muted">
              Cited in <span className="tabular-nums text-ink">{nf(total)}</span> {total === 1 ? "place" : "places"} across the corpus.
              {passages > counts.L && <> {counts.L === 1 ? "The one talk cites" : `The ${nf(counts.L)} talks cite`} it in <span className="tabular-nums text-ink">{nf(passages)}</span> passages.</>}
            </p>
          )}
        </div>
        {!waiting && talks.length >= 2 && <Link to={to.compare(id)} className={cn(btn, "border-accent/40 text-ink")}><Columns3 className="size-4 text-accent" />Compare talks side by side</Link>}
      </div>

      {waiting ? <HubSkeleton rows={Math.min(Math.max(cited, 1), 6)} chart={cited > 2} />
        : x.error ? <div className="card p-6 text-sm text-muted">The citation index is not available right now.</div>
        : total === 0 ? <div className="card p-8 text-center text-muted">No other part of the corpus cites this verse directly.</div>
        : (
          <div className="card overflow-hidden">
            {byYear.length > 1 && (
              <div className="border-b border-line px-4 pb-3 pt-4 sm:px-6">
                <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  <span className="font-medium text-ink">Citations by year</span>
                  <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-lectures" />Talks</span>
                  <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-letters" />Letters</span>
                  {yearNow
                    ? <button type="button" onClick={() => setYear(null)} aria-label={`Clear the year filter (${yearNow.y})`} className="ml-auto inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-accent"><X className="size-3" />{yearText(yearNow)}</button>
                    : <span className="ml-auto text-faint">Select a year to filter the list</span>}
                </div>
                <div className="flex h-16 items-end gap-[3px]" role="group" aria-label="Talks and letters that cite this verse, by year — select a year to filter the list">
                  {byYear.map((d) => {
                    const n = d.L + d.T;
                    return (
                      <button key={d.y} type="button" disabled={!n} onClick={() => { setYear(year === d.y ? null : d.y); setLimit(PAGE); if (cur !== "L" && cur !== "T") setTab(d.L ? "L" : "T"); }}
                        title={yearText(d)} aria-label={yearText(d)} aria-pressed={year === d.y}
                        className={cn("group flex h-full min-w-0 flex-1 flex-col justify-end rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent", year && year !== d.y && "opacity-35")}>
                        <span className="block w-full rounded-t-[2px] bg-letters transition-opacity group-hover:opacity-80" style={{ height: `${(d.T / maxYear) * 100}%` }} />
                        <span className={cn("block w-full bg-lectures transition-opacity group-hover:opacity-80", !d.T && "rounded-t-[2px]")} style={{ height: `${(d.L / maxYear) * 100}%`, minHeight: d.L ? 2 : 0 }} />
                        {!n && <span className="block h-px w-full bg-line" />}
                      </button>
                    );
                  })}
                </div>
                {/* the years, each under its own bar */}
                <div aria-hidden className="mt-1 flex h-3.5 gap-[3px] text-[10px] leading-none tabular-nums text-faint">
                  {byYear.map((d, i) => (
                    <span key={d.y} className="relative min-w-0 flex-1">
                      {labelled(i) && (
                        <span className={cn("absolute top-0 whitespace-nowrap", byYear.length <= 14 ? "left-1/2 -translate-x-1/2" : i === 0 ? "left-0" : i === byYear.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2", year === d.y && "font-semibold text-accent")}>
                          {byYear.length > 6 && byYear.length <= 14 ? <><span className="sm:hidden">’{d.y.slice(2)}</span><span className="max-sm:hidden">{d.y}</span></> : d.y}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-faint">
                  Each bar counts the talks and letters of that year that cite this verse; the tallest stands for {nf(maxYear)}.
                  {undated > 0 && <> {undated === 1 ? "One undated item is" : `${nf(undated)} undated items are`} not on the chart.</>}
                </p>
              </div>
            )}

            <div role="tablist" aria-label="Citation sources" className="flex gap-1 overflow-x-auto border-b border-line px-2 pt-2 scrollbar-thin sm:px-4">
              {TABS.map((t) => (
                <button key={t.k} role="tab" type="button" id={`${uid}-tab-${t.k}`} aria-controls={`${uid}-panel`} aria-selected={cur === t.k} disabled={!counts[t.k]} onClick={() => pick(t.k)}
                  className={cn("-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors disabled:opacity-35", cur === t.k ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink")}>
                  <t.icon className={cn("size-4", t.color)} />{t.label}
                  <span className="rounded-full bg-raised px-1.5 text-xs tabular-nums text-muted">{filtered[t.k] != null ? `${nf(filtered[t.k]!)} of ${nf(counts[t.k])}` : nf(counts[t.k])}</span>
                </button>
              ))}
            </div>

            <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${cur}`}>
            <ul className="divide-y divide-line/70">
              {cur === "L" && fTalks.slice(0, limit).map((t) => (
                <li key={t.id} className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-raised/50 sm:flex-row sm:items-baseline sm:gap-4 sm:px-6">
                  <span className="w-28 shrink-0 text-xs tabular-nums text-faint">{fmtDate(t.stub?.d, { year: "numeric", month: "short", day: "numeric" })}</span>
                  <span className="min-w-0 flex-1">
                    <Link to={to.lecture(t.id, t.segs[0])} className="font-medium text-ink hover:text-accent">{t.stub?.t ?? t.id}</Link>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                      {t.stub?.loc && <span>{t.stub.loc}</span>}
                      {t.stub && <span className={t.stub.col === "CONV" ? "text-convo" : "text-lectures"}>{catLabel(t.stub.cat)}</span>}
                      {t.segs.length > 0 && <span className="flex flex-wrap items-center gap-1">
                        {t.segs.slice(0, 8).map((s) => <Link key={s} to={to.lecture(t.id, s)} title={`Open at segment ${s}`} className="rounded bg-raised px-1.5 tabular-nums text-muted hover:bg-accent-soft hover:text-accent">§{s}</Link>)}
                        {t.segs.length > 8 && <span className="text-faint">+{t.segs.length - 8}</span>}
                      </span>}
                    </span>
                  </span>
                </li>
              ))}
              {cur === "T" && fLetters.slice(0, limit).map((t) => (
                <li key={t.id} className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-raised/50 sm:flex-row sm:items-baseline sm:gap-4 sm:px-6">
                  <span className="w-28 shrink-0 text-xs tabular-nums text-faint">{fmtDate(t.stub?.d, { year: "numeric", month: "short", day: "numeric" })}</span>
                  <span className="min-w-0 flex-1">
                    <Link to={to.letter(t.id)} className="font-medium text-ink hover:text-accent">{t.stub ? `Letter to ${t.stub.to}` : t.id}</Link>
                    {t.stub?.loc && <span className="ml-2 text-xs text-muted">{t.stub.loc}</span>}
                    {t.stub?.sn && <span className="mt-0.5 line-clamp-2 block font-serif text-sm text-muted">{t.stub.sn}</span>}
                  </span>
                </li>
              ))}
              {cur === "B" && chapters.slice(0, limit).map((c) => (
                <li key={c.stem} className="flex flex-col gap-0.5 px-4 py-3 transition-colors hover:bg-raised/50 sm:px-6">
                  <Link to={to.proseChapter(c.meta?.code ?? c.stem.split("_")[0], c.stem)} className="font-medium text-ink hover:text-accent">{c.meta?.title || c.stem}</Link>
                  <span className="text-xs text-books">{c.meta?.book ?? "Prose book"}</span>
                </li>
              ))}
              {cur === "V" && (
                <li className="flex flex-wrap gap-2 px-4 py-4 sm:px-6">
                  {purports.slice(0, limit * 3).map((v) => (
                    <span key={v} className="inline-flex items-center overflow-hidden rounded-full border border-line bg-surface text-sm">
                      <Link to={to.verse(v)} className="py-1 pl-3 pr-2 text-ink hover:text-accent">{verseLabel(v)}</Link>
                      <button type="button" onClick={() => openVerse(v)} aria-label={`Preview ${verseLabel(v)}`} title="Preview in side panel" className="grid h-full place-items-center border-l border-line px-2 text-faint hover:bg-accent-soft hover:text-accent"><Eye className="size-3.5" /></button>
                    </span>
                  ))}
                </li>
              )}
              {shown === 0 && <li className="px-6 py-8 text-center text-sm text-muted">Nothing from {year} in this tab.</li>}
            </ul>
            </div>
            {shown > (cur === "V" ? limit * 3 : limit) && (
              <div className="border-t border-line p-3 text-center">
                <button type="button" onClick={() => setLimit((l) => l + PAGE * 3)} className={btn}>Show more <span className="tabular-nums text-faint">({nf(shown - (cur === "V" ? limit * 3 : limit))} remaining)</span></button>
              </div>
            )}
          </div>
        )}
    </section>
  );
}

/** The hub while the citation index and the lists it names are on their way: the same card, of about the size it will have. */
function HubSkeleton({ rows, chart }: { rows: number; chart: boolean }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="card overflow-hidden">
      <span className="sr-only">Tracing citations…</span>
      <div aria-hidden>
        {chart && (
          <div className="border-b border-line px-4 pb-3 pt-4 sm:px-6">
            <span className="skeleton block h-3 w-44" />
            <div className="mt-3 flex h-16 items-end gap-[3px]">{[30, 55, 80, 100, 70, 85, 60, 75, 50, 65, 40, 35].map((h, i) => <span key={i} className="skeleton block flex-1 rounded-b-none" style={{ height: `${h}%` }} />)}</div>
            <div className="mt-1 h-3.5" />
            <span className="skeleton mt-2 block h-2.5 w-64 max-w-full" />
          </div>
        )}
        <div className="flex gap-6 border-b border-line px-5 py-3.5 sm:px-7">{[14, 16, 14].map((w, i) => <span key={i} className="skeleton block h-4" style={{ width: `${w * 0.25}rem` }} />)}</div>
        <ul className="divide-y divide-line/70">
          {Array.from({ length: rows }, (_, i) => (
            <li key={i} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-6">
              <span className="skeleton block h-3 w-24 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-2"><span className="skeleton block h-4" style={{ width: `${[62, 48, 70, 54, 66, 44][i % 6]}%` }} /><span className="skeleton block h-3 w-40 max-w-full" /></span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

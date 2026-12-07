/* "Where this verse is discussed" — every talk, letter, book chapter and purport that cites a verse. */
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookText, Columns3, Eye, Footprints, Mail, Mic, ScrollText, X } from "lucide-react";
import { getJSON, indexUrl, useBooks, useCiteCounts, useLectureMap, useLectures, useLetterMap, useLetters, useXref } from "@/lib/data";
import type { LectureStub, LetterStub, Stats } from "@/lib/types";
import { catLabel, fmtDate, to, verseLabel } from "@/lib/refs";
import { useUi } from "@/lib/store";
import { nf, TabPanel, Tabs } from "@/components/ui";
import { cn } from "@/lib/cn";
import { TOP_VERSES, verseJourneySlug } from "@/features/journeys/definitions";
import { prefersReducedMotion } from "@/features/shell/dom";
import { btn } from "./bits";

type Tab = "L" | "T" | "B" | "V";
/** `param`: the tab's name in the address (?in=letters) */
const TABS: { k: Tab; param: string; label: string; icon: typeof Mic; color: string }[] = [
  { k: "L", param: "talks", label: "Talks", icon: Mic, color: "text-lectures" },
  { k: "T", param: "letters", label: "Letters", icon: Mail, color: "text-letters" },
  { k: "B", param: "books", label: "Books", icon: BookText, color: "text-books" },
  { k: "V", param: "purports", label: "Purports", icon: ScrollText, color: "text-verses" },
];
const PAGE = 40;
const MAX_COMPARE = 3;
/** a link that is the title of a row: 44 px high on a phone (R12, A1a-22) */
const TAP = "max-sm:inline-flex max-sm:min-h-11 max-sm:items-center";
const yearOf = (d: string | null | undefined) => (d ? d.slice(0, 4) : null);
const plural = (n: number, one: string, many = `${one}s`) => `${nf(n)} ${n === 1 ? one : many}`;

/** What cites a verse, counted the one way both the hub and the verse page's foot row count it (A1a-12): `places` —
 *  each talk, letter, book chapter and purport once; `passages` — each passage of a talk that cites the verse, and each
 *  letter, chapter and purport. A recording kept in two transcript files (LectureStub.dupOf) is one talk: its second
 *  file is left out when the first cites the verse too (A10b-29), as on the talks page and the compare page.
 *  `waiting` until the lists that name them are in. */
export function useCitations(id: string) {
  const x = useXref(id);
  const lm = useLectureMap(), tm = useLetterMap(), books = useBooks();
  const lectureList = useLectures(), letterList = useLetters();      // the lists the two maps are built from (for their error state)
  const g = useMemo(() => {
    const talks = new Map<string, number[]>(); const letters = new Set<string>(); const chapters = new Set<string>(); const purports = new Set<string>();
    for (const [k, src, seg] of x.data ?? []) {
      if (k === "L") { const a = talks.get(src) ?? []; if (seg != null && !a.includes(seg)) a.push(seg); talks.set(src, a); }
      else if (k === "T") letters.add(src);
      else if (k === "B") chapters.add(src);
      else if (k === "V" && src !== id) purports.add(src);
    }
    if (lm.data) for (const lid of [...talks.keys()]) { const first = lm.data.get(lid)?.dupOf; if (first && talks.has(first)) talks.delete(lid); }
    return { talks, letters, chapters, purports };
  }, [x.data, id, lm.data]);
  /* The list needs the titles and dates of what it lists: wait for them rather than show bare file names first. */
  const waiting = x.isLoading
    || (g.talks.size > 0 && !lm.data && !lectureList.isError)
    || (g.letters.size > 0 && !tm.data && !letterList.isError)
    || (g.chapters.size > 0 && !books.data && !books.isError);
  const counts: Record<Tab, number> = { L: g.talks.size, T: g.letters.size, B: g.chapters.size, V: g.purports.size };
  let talkPassages = 0;
  for (const segs of g.talks.values()) talkPassages += Math.max(1, segs.length);      // a talk can cite the verse in several of its passages
  const places = counts.L + counts.T + counts.B + counts.V;
  return { x, lm, tm, books, g, waiting, counts, places, talkPassages, passages: talkPassages + counts.T + counts.B + counts.V };
}

/** The verse page's foot row: the hub's own two figures, as a link to the hub. Nothing until they are known. */
export function CitedFigure({ id, className }: { id: string; className?: string }) {
  const c = useCitations(id);
  if (c.waiting || c.x.error || !c.places) return null;
  const toHub = (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById("verse-hub")?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    document.getElementById("hub-title")?.focus({ preventScroll: true });
  };
  return (
    <a href="#verse-hub" onClick={toHub} title="Every talk, letter, book chapter and purport that cites this verse, each once; a talk can cite it in several of its passages"
      className={cn("text-xs tabular-nums text-muted underline-offset-4 hover:text-accent hover:underline", className)}>
      Cited in {nf(c.places)} {c.places === 1 ? "place" : "places"}{c.passages > c.places ? ` (${nf(c.passages)} passages)` : ""}
    </a>
  );
}

/** Does the verse have its path "… through the years" (journeys, block "the most-cited verses": the first TOP_VERSES
 *  of stats.topCited that a talk cites)? stats.json is asked for only when the verse's own count could put it there —
 *  topCited is the citation index in order, so a verse counted less than the TOP_VERSES-th count is not among them. */
function useVerseJourney(id: string, talks: number) {
  const cc = useCiteCounts();
  const floor = useMemo(() => (cc.data ? Object.values(cc.data).sort((a, b) => b - a)[TOP_VERSES - 1] ?? Infinity : Infinity), [cc.data]);
  const mine = cc.data?.[id] ?? 0;
  const stats = useQuery({ queryKey: ["index", "stats.json"], queryFn: () => getJSON<Stats>(indexUrl("stats.json")), enabled: talks > 0 && mine > 0 && mine >= floor, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
  return talks > 0 ? verseJourneySlug(id, stats.data) : null;     // the journeys' own rule (A3b-17)
}

/** `cited`: how often the citation index counts this verse — only used to size the placeholder while the list loads. */
export function VerseHub({ id, cited = 0 }: { id: string; cited?: number }) {
  const { x, lm, tm, books, g, waiting, counts, places: total, talkPassages, passages } = useCitations(id);
  const uid = "verse-hub";
  const openVerse = useUi((s) => s.openVerse);
  /* the tab and the year are part of the address (?in=letters&y=1972): Back from a letter finds the hub as it was left,
     and a filtered list can be sent or bookmarked (A1a-08). The hub answers at once from its own state; the address
     follows, written from the live one, so that two choices in quick succession both stay. */
  const [sp, setSp] = useSearchParams();
  const [tab, setTab] = useState<Tab | null>(() => TABS.find((t) => t.param === sp.get("in"))?.k ?? null);
  const [year, setYear] = useState<string | null>(() => { const y = sp.get("y"); return y && /^\d{4}$/.test(y) ? y : null; });
  const patch = (kv: Record<string, string | null>) => {
    const n = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(kv)) { if (v == null) n.delete(k); else n.set(k, v); }
    setSp(n, { replace: true, preventScrollReset: true });
  };
  const [limit, setLimit] = useState(PAGE);
  const [picked, setPicked] = useState<string[]>([]);      // talks ticked for "Compare these" (A1a-26)
  const journey = useVerseJourney(id, counts.L);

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

  const cur: Tab = tab && counts[tab] ? tab : (TABS.find((t) => counts[t.k])?.k ?? "L");
  const paramOf = (t: Tab) => TABS.find((x) => x.k === t)!.param;
  const pick = (t: Tab) => { setTab(t); setLimit(PAGE); patch({ in: paramOf(t) }); };
  /** A year filters the talks and letters: from a tab that has nothing of that year, the list goes to the one that has. */
  const chooseYear = (y: string | null) => {
    const d = y ? byYear.find((b) => b.y === y) : undefined;
    const to2: Tab | null = d && !(cur === "L" && d.L) && !(cur === "T" && d.T) ? (d.L ? "L" : "T") : null;
    setYear(y); if (to2) setTab(to2); setLimit(PAGE);
    patch({ y, ...(to2 ? { in: paramOf(to2) } : {}) });
  };
  const inYear = <S extends { d: string | null }>(s: S | undefined) => !year || yearOf(s?.d) === year;
  const fTalks = talks.filter((t) => inYear(t.stub)), fLetters = letters.filter((t) => inYear(t.stub));
  const shown = cur === "L" ? fTalks.length : cur === "T" ? fLetters.length : cur === "B" ? chapters.length : purports.length;
  const filtered: Partial<Record<Tab, number>> = year ? { L: fTalks.length, T: fLetters.length } : {};
  const yearNow = year ? byYear.find((d) => d.y === year) : undefined;
  const yearText = (d: { y: string; L: number; T: number }) => `${d.y}: ${plural(d.L, "talk")}, ${plural(d.T, "letter")}`;
  const compareHref = picked.length >= 2 ? `${to.compare(id)}?${picked.map((p, i) => `${"abc"[i]}=${encodeURIComponent(p)}`).join("&")}${picked.length === 3 ? "&n=3" : ""}` : null;
  const tick = (lid: string, on: boolean) => setPicked((p) => (on ? (p.includes(lid) || p.length >= MAX_COMPARE ? p : [...p, lid]) : p.filter((x) => x !== lid)));

  return (
    <section id="verse-hub" aria-labelledby="hub-title" className="no-print mt-16 scroll-mt-20">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">Verse hub</div>
          <h2 id="hub-title" tabIndex={-1} className="h-section mt-1 outline-none">Where this verse is discussed</h2>
          {!waiting && total > 0 && (
            <p className="mt-1 text-sm text-muted">
              Cited in <span className="tabular-nums text-ink">{nf(total)}</span> {total === 1 ? "place" : "places"} across the corpus
              {passages > total
                ? <>, in <span className="tabular-nums text-ink">{nf(passages)}</span> passages: {counts.L === 1 ? "the one talk cites" : `the ${nf(counts.L)} talks cite`} it in <span className="tabular-nums text-ink">{nf(talkPassages)}</span> of them.</>
                : "."}
            </p>
          )}
        </div>
        {!waiting && (journey || talks.length >= 2) && (
          <div className="flex flex-wrap gap-2">
            {journey && <Link to={to.journey(journey)} title="A guided journey: the verse, then the talks that cite it, in date order" className={cn(btn, "max-sm:min-h-11")}><Footprints className="size-4 text-accent" />{verseLabel(id)} through the years</Link>}
            {talks.length >= 2 && <Link to={to.compare(id)} className={cn(btn, "border-accent/40 text-ink max-sm:min-h-11")}><Columns3 className="size-4 text-accent" />Compare talks side by side</Link>}
          </div>
        )}
      </div>

      {waiting ? <HubSkeleton rows={Math.min(Math.max(cited, 1), 6)} chart={cited > 2} />
        : x.error ? <div className="card p-6 text-sm text-muted">The citation index is not available right now.</div>
        : total === 0 ? <div className="card p-6 text-center text-muted">No other part of the corpus cites this verse directly.</div>
        : (
          <div className="card overflow-hidden">
            {/* R11: a chart needs five years with a citation (the list below carries fewer); it stays while a year filter is set, so it can be cleared (A9d-22) */}
            {(byYear.filter((d) => d.L + d.T > 0).length >= 5 || yearNow) && (
              <div className="border-b border-line px-4 pb-3 pt-4 sm:px-6">
                <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  <span className="font-medium text-ink">Citations by year</span>
                  <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-lectures" />Talks</span>
                  <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-letters" />Letters</span>
                  {yearNow
                    ? <button type="button" onClick={() => chooseYear(null)} aria-label={`Clear the year filter (${yearNow.y})`} className="ml-auto inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-accent max-sm:min-h-11"><X className="size-3" />{yearText(yearNow)}</button>
                    : <span className="ml-auto text-faint max-sm:hidden">Select a year to filter the list</span>}
                </div>
                {/* on a phone the bars are too narrow for a finger (R12): there they are a picture, and the year is chosen in the list under them */}
                <div className="flex h-16 items-end gap-[3px]" role="group" aria-label="Talks and letters that cite this verse, by year — select a year to filter the list">
                  {byYear.map((d) => {
                    const n = d.L + d.T;
                    return (
                      <button key={d.y} type="button" disabled={!n} onClick={() => chooseYear(year === d.y ? null : d.y)}
                        title={yearText(d)} aria-label={yearText(d)} aria-pressed={year === d.y}
                        className={cn("group flex h-full min-w-0 flex-1 flex-col justify-end rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent max-sm:pointer-events-none", year && year !== d.y && "opacity-35")}>
                        <span className="block w-full rounded-t-[2px] bg-letters transition-opacity group-hover:opacity-80" style={{ height: `${(d.T / maxYear) * 100}%` }} />
                        <span className={cn("block w-full bg-lectures transition-opacity group-hover:opacity-80", !d.T && "rounded-t-[2px]")} style={{ height: `${(d.L / maxYear) * 100}%`, minHeight: d.L ? 2 : 0 }} />
                        {!n && <span className="block h-px w-full bg-line" />}
                      </button>
                    );
                  })}
                </div>
                {/* the years, each under its own bar */}
                <div aria-hidden className="mt-1 flex h-3.5 gap-[3px] text-[11px] leading-none tabular-nums text-faint">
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
                <label className="mt-3 flex items-center gap-2 text-xs text-muted sm:hidden">
                  Year
                  <select value={year ?? ""} onChange={(e) => chooseYear(e.target.value || null)} className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm text-ink">
                    <option value="">All years</option>
                    {byYear.filter((d) => d.L + d.T).map((d) => <option key={d.y} value={d.y}>{yearText(d)}</option>)}
                  </select>
                </label>
                <p className="mt-2 text-xs text-faint">
                  Each bar counts the talks and letters of that year that cite this verse; the tallest stands for {nf(maxYear)}.
                  {undated > 0 && <> {undated === 1 ? "One undated item is" : `${nf(undated)} undated items are`} not on the chart.</>}
                </p>
              </div>
            )}

            {/* one tab stop for the list; ← → Home End move between the tabs, never to another verse (A1a-23) */}
            <Tabs variant="underline" idBase={uid} aria-label="Citation sources" value={cur} onChange={pick} className="px-4 pt-3 sm:px-6"
              tabs={TABS.map((t) => ({
                id: t.k, label: t.label, icon: <t.icon aria-hidden className={t.color} />, disabled: !counts[t.k],
                count: filtered[t.k] != null ? `${nf(filtered[t.k]!)} of ${nf(counts[t.k])}` : nf(counts[t.k]),
              }))} />

            {TABS.map((t) => (
              <TabPanel key={t.k} idBase={uid} id={t.k} active={cur === t.k} className="focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
                {cur === "L" && talks.length >= 2 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line/70 px-4 py-2 text-xs text-muted sm:px-6" aria-live="polite">
                    {compareHref
                      ? <Link to={compareHref} className={cn(btn, "max-sm:min-h-11")}><Columns3 className="size-4 text-accent" />Compare these {picked.length === 3 ? "three" : "two"} talks</Link>
                      : <span>{picked.length === 1 ? "Tick one more talk to compare the two." : `Tick two or three talks to read them side by side.`}</span>}
                    {picked.length > 0 && <button type="button" onClick={() => setPicked([])} className="text-faint underline-offset-4 hover:text-accent hover:underline max-sm:min-h-11">Clear</button>}
                  </div>
                )}
                <ul className="divide-y divide-line/70">
                  {cur === "L" && fTalks.slice(0, limit).map((t) => (
                    <li key={t.id} className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-raised/50 sm:flex-row sm:items-baseline sm:gap-4 sm:px-6">
                      <span className="w-28 shrink-0 text-xs tabular-nums text-faint">{fmtDate(t.stub?.d, { year: "numeric", month: "short", day: "numeric" })}</span>
                      <span className="min-w-0 flex-1">
                        <Link to={to.lecture(t.id, t.segs[0])} className={cn("font-medium text-ink hover:text-accent sm:inline-flex sm:min-h-6 sm:items-center", TAP)}>{t.stub?.t ?? t.id}</Link>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                          {t.stub?.loc && <span>{t.stub.loc}</span>}
                          {t.stub && <span className="text-lectures">{catLabel(t.stub.cat)}</span>}
                          {/* a passage chip is 44 × 44 px on a phone, and four of them stand there before "+N" (R12) */}
                          {t.segs.length > 0 && <span className="flex flex-wrap items-center gap-1">
                            {t.segs.slice(0, 8).map((s, i) => <Link key={s} to={to.lecture(t.id, s)} title={`Open at segment ${s}`} className={cn("rounded bg-raised px-1.5 tabular-nums text-muted hover:bg-accent-soft hover:text-accent sm:inline-flex sm:min-h-6 sm:items-center max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center", i >= 4 && "max-sm:hidden")}>§{s}</Link>)}
                            {t.segs.length > 4 && <span className="text-faint sm:hidden">+{t.segs.length - 4}</span>}
                            {t.segs.length > 8 && <span className="text-faint max-sm:hidden">+{t.segs.length - 8}</span>}
                          </span>}
                        </span>
                      </span>
                      {talks.length >= 2 && (
                        <label className="flex shrink-0 cursor-pointer items-center gap-1.5 self-start text-xs text-muted hover:text-ink max-sm:min-h-11 sm:self-center">
                          <input type="checkbox" checked={picked.includes(t.id)} disabled={!picked.includes(t.id) && picked.length >= MAX_COMPARE}
                            onChange={(e) => tick(t.id, e.target.checked)} className="size-4 accent-[var(--accent)]" />
                          Compare<span className="sr-only">: {t.stub?.t ?? t.id}</span>
                        </label>
                      )}
                    </li>
                  ))}
                  {cur === "T" && fLetters.slice(0, limit).map((t) => (
                    <li key={t.id} className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-raised/50 sm:flex-row sm:items-baseline sm:gap-4 sm:px-6">
                      <span className="w-28 shrink-0 text-xs tabular-nums text-faint">{fmtDate(t.stub?.d, { year: "numeric", month: "short", day: "numeric" })}</span>
                      <span className="min-w-0 flex-1">
                        <Link to={to.letter(t.id)} className={cn("font-medium text-ink hover:text-accent", TAP)}>{t.stub ? `Letter to ${t.stub.to}` : t.id}</Link>
                        {t.stub?.loc && <span className="ml-2 text-xs text-muted">{t.stub.loc}</span>}
                        {t.stub?.sn && <span className="mt-0.5 line-clamp-2 block font-serif text-sm text-muted">{t.stub.sn}</span>}
                      </span>
                    </li>
                  ))}
                  {cur === "B" && chapters.slice(0, limit).map((c) => (
                    <li key={c.stem} className="flex flex-col gap-0.5 px-4 py-3 transition-colors hover:bg-raised/50 sm:px-6">
                      <Link to={to.proseChapter(c.meta?.code ?? c.stem.split("_")[0], c.stem)} className={cn("font-medium text-ink hover:text-accent", TAP)}>{c.meta?.title || c.stem}</Link>
                      <span className="text-xs text-books">{c.meta?.book ?? "Prose book"}</span>
                    </li>
                  ))}
                  {cur === "V" && (
                    <li className="flex flex-wrap gap-2 px-4 py-4 sm:px-6">
                      {purports.slice(0, limit * 3).map((v) => (
                        <span key={v} className="inline-flex items-center overflow-hidden rounded-full border border-line bg-surface text-sm">
                          <Link to={to.verse(v)} className="py-1 pl-3 pr-2 text-ink hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{verseLabel(v)}</Link>
                          <button type="button" onClick={() => openVerse(v)} aria-label={`Preview ${verseLabel(v)}`} title="Preview in side panel" className="grid h-full place-items-center self-stretch border-l border-line px-2 text-faint hover:bg-accent-soft hover:text-accent max-sm:min-w-11"><Eye className="size-3.5" /></button>
                        </span>
                      ))}
                    </li>
                  )}
                  {shown === 0 && <li className="px-6 py-8 text-center text-sm text-muted">Nothing from {year} in this tab.</li>}
                </ul>
              </TabPanel>
            ))}
            {shown > (cur === "V" ? limit * 3 : limit) && (
              <div className="border-t border-line p-3 text-center">
                <button type="button" onClick={() => setLimit((l) => l + PAGE * 3)} className={cn(btn, "max-sm:min-h-11")}>Show more <span className="tabular-nums text-faint">({nf(shown - (cur === "V" ? limit * 3 : limit))} remaining)</span></button>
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

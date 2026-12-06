import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronDown, Dices, Search, X } from "lucide-react";
import { getJSON, indexUrl, useQaIndex } from "@/lib/data";
import { catLabel, fmtDate, fold, to } from "@/lib/refs";
import { inLens, useTimeLens } from "@/lib/store";
import { LensNotice } from "@/features/explore/LensNotice";
import type { LectureStub, Place, QaItem } from "@/lib/types";
import { Empty, ErrorState, Page, PageHeader, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { CHIP_ON, FacetRow, Holding, TallLoading, Tally } from "@/features/letters/parts";
import { TalkInline } from "./Transcript";
import { CAT_GROUPS, askerBase, askerLabel, catGroup, isQuestionRow, talkDateLabel, talkKindColor } from "./lib";
import { ONE_LINE_ROW, PILL_FOCUS } from "./controls";
import { QuestionSwitch } from "./QuestionSwitch";
import { repair, yearOfTalkId } from "./questions";

const TITLE = "Questions people asked Śrīla Prabhupāda";
/** One name for this page everywhere (menu, shortcuts, My Atlas, the buttons that lead here): "Questions people asked". */
const EYEBROW = "In the exact words of the talks · 1966–1977";
const PAGE = 30;
const hayCache = new WeakMap<QaItem, string>();
const hayOf = (it: QaItem) => {
  let h = hayCache.get(it);
  if (h == null) { h = fold(`${it.q} ${it.a} ${it.who} ${it.loc ?? ""}`); hayCache.set(it, h); }
  return h;
};
const yearSort = (a: string, b: string) => (a === "unknown" ? 1 : b === "unknown" ? -1 : a.localeCompare(b));
const yearName = (y: string) => (y === "unknown" ? "Undated" : y);
/* Date order, both ways. Within one talk the questions always stand in the order they were asked; undated rows come last. */
const inTalk = (a: QaItem, b: QaItem) => a.lec.localeCompare(b.lec) || a.seg - b.seg || a.id.localeCompare(b.id);
const oldest = (a: QaItem, b: QaItem) => (a.d ?? "9999").localeCompare(b.d ?? "9999") || inTalk(a, b);
const newest = (a: QaItem, b: QaItem) => (b.d ?? "0000").localeCompare(a.d ?? "0000") || inTalk(a, b);
/** The named kinds of talk first, in their fixed order; the smaller occasions after them, by name. */
const NAMED_KINDS = CAT_GROUPS.filter((g) => g !== "other");
const catRank = (c: string) => { const g = catGroup(c); return g === "other" ? CAT_GROUPS.length : CAT_GROUPS.indexOf(g); };
const catOrder = (a: [string, number], b: [string, number]) => catRank(a[0]) - catRank(b[0]) || catLabel(a[0]).localeCompare(catLabel(b[0]));
/** `?who=` is a name as the transcripts spell it, or a person's slug (the link on a person's page). */
const looksLikeSlug = (s: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);

/* Is a clamped block actually cut off? One observer for every card; a card is measured only while it is collapsed. */
const cutChecks = new WeakMap<Element, () => void>();
const cutWatch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver((entries) => { for (const e of entries) cutChecks.get(e.target)?.(); });
function useCut<T extends HTMLElement>(open: boolean) {
  const ref = useRef<T>(null);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const check = () => setCut(el.scrollHeight - el.clientHeight > 2);
    check();
    cutChecks.set(el, check); cutWatch?.observe(el);
    return () => { cutWatch?.unobserve(el); cutChecks.delete(el); };
  }, [open]);
  return [ref, cut] as const;
}

/** Who asked: a plain grey chip (people are not collections, so they carry no colour); a link when the person has a page. */
function Asker({ it }: { it: QaItem }) {
  const a = askerLabel(it.who);       // "Question [translated]" and the like are labels, not names
  const cls = "inline-flex max-w-full items-center rounded-full bg-raised px-2 py-0.5 font-sans text-xs font-medium text-muted";
  return it.whoSlug
    ? <Link to={to.person(it.whoSlug)} title={`${it.who} — letters and talks`} className={cn(cls, "underline-offset-2 hover:text-ink hover:underline max-sm:min-h-11 max-sm:px-3")}><span className="truncate">{a.name}</span></Link>
    : <span title={a.note} className={cls}><span className="truncate">{a.name}</span></span>;
}

const QaCard = memo(function QaCard({ it, featured }: { it: QaItem; featured?: boolean }) {
  const [open, setOpen] = useState(!!featured);
  const [qRef, qCut] = useCut<HTMLHeadingElement>(open);
  const [aRef, aCut] = useCut<HTMLParagraphElement>(open);
  const more = !featured && (qCut || aCut);
  return (
    <article className={cn("card relative overflow-hidden", featured ? "p-6" : "p-5")}>
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: talkKindColor(it.cat) }} aria-hidden />
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-xs text-muted">
        <Asker it={it} />
        <span>{askerLabel(it.who).label ? "" : "asked "}{it.d ? `on ${fmtDate(it.d, { day: "numeric", month: "short", year: "numeric" })}` : ""}{it.loc ? ` in ${it.loc}` : ""}</span>
      </div>
      {/* the question in the reading face, never the display face: some run to ten lines */}
      {/* question and answer follow the reader's reading size (Display menu: --reading-scale), as the transcript does */}
      <h3 ref={qRef} className={cn("font-serif font-medium text-ink", featured ? "text-[length:calc(1.25rem*var(--reading-scale,1))] leading-[1.6]" : "text-[length:calc(1.0625rem*var(--reading-scale,1))] leading-[1.65]", !open && "line-clamp-6")}><TalkInline text={it.q} /></h3>
      <div className="mt-3 border-t border-line pt-3">
        <div className="label mb-1">Śrīla Prabhupāda</div>
        <p ref={aRef} className={cn("font-serif text-ink/90", featured ? "text-[length:calc(1.0625rem*var(--reading-scale,1))] leading-[1.65]" : "text-[length:calc(1rem*var(--reading-scale,1))] leading-[1.75]", !open && "line-clamp-5")}><TalkInline text={it.a} /></p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 font-sans text-xs">
        <span className="chip !px-2 !py-0.5"><span className="size-1.5 rounded-full" style={{ background: talkKindColor(it.cat) }} aria-hidden />{catLabel(it.cat)}</span>
        {(more || (open && !featured)) && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 rounded-full py-1 text-muted hover:text-ink max-sm:min-h-11 max-sm:px-2">
            {open ? "Less" : "More"}<ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
          </button>
        )}
        <span className="ml-auto flex items-center gap-2">
          <BookmarkButton kind="qa" id={it.id} title={it.q.slice(0, 90)} href={to.lecture(it.lec, it.seg)} />
          <Link to={to.lecture(it.lec, it.seg)} className="inline-flex items-center gap-1 font-medium text-accent hover:underline max-sm:min-h-11">Read in context<ArrowRight className="size-3.5" aria-hidden /></Link>
        </span>
      </div>
    </article>
  );
});

/** Questions per year: a bar chart whose bars choose the year. Every bar is a button that says its year and its number.
 *  On a phone the bars are narrow, so the same years stand below as a row of full-size chips (see the "Year" row). */
function YearBars({ years, value, onPick, outside }: { years: [string, number][]; value: string; onPick: (y: string) => void; outside: (y: string) => boolean }) {
  const max = Math.max(1, ...years.map(([, n]) => n));
  return (
    <div className="flex items-end gap-1 sm:gap-2" role="group" aria-label="Questions per year. Choose a year">
      {years.map(([y, n]) => {
        const on = value === y, off = outside(y);
        const what = `${yearName(y)}: ${nf(n)} ${n === 1 ? "question" : "questions"}${off ? " (outside the time lens)" : ""}`;
        return (
          <button key={y} type="button" aria-pressed={on} onClick={() => onPick(on ? "all" : y)} aria-label={what} title={what}
            className={cn("group flex min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-lg px-0.5 pb-1.5 pt-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-accent",
              on ? "bg-accent-soft" : "hover:bg-raised", off && !on && "opacity-40")}>
            <span className={cn("whitespace-nowrap text-[11px] tabular-nums leading-none max-sm:text-xs max-sm:leading-none", on ? "font-semibold text-accent" : "text-muted max-sm:opacity-0")}>{nf(n)}</span>
            <span className="flex h-14 w-full items-end justify-center">
              <span className={cn("w-full max-w-9 rounded-t bg-lectures transition-opacity", !on && value !== "all" && "opacity-45 group-hover:opacity-80")} style={{ height: `${Math.max(2, (n / max) * 56)}px` }} />
            </span>
            <span className={cn("text-[11px] tabular-nums leading-none max-sm:text-xs max-sm:leading-none", on ? "font-semibold text-accent" : "text-muted")}>{y === "unknown" ? "n.d." : `’${y.slice(2)}`}</span>
          </button>
        );
      })}
    </div>
  );
}

function useColumns(ref: React.RefObject<HTMLDivElement | null>, ready: boolean) {
  const [n, setN] = useState(() => (typeof window === "undefined" ? 1 : window.innerWidth < 700 ? 1 : window.innerWidth < 1180 ? 2 : 3));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const calc = (w: number) => setN(w < 640 ? 1 : w < 1080 ? 2 : 3);
    calc(el.clientWidth);
    const ro = new ResizeObserver(([e]) => calc(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, ready]);
  return n;
}

export default function QaPage() {
  const index = useQaIndex();
  const lens = useTimeLens();
  const reduce = useReducedMotion();
  const [sp, setSp] = useSearchParams();
  /** A choice (a year, a chip, a menu) is one step of Back; typing replaces the entry it started from. */
  const set = (patch: Record<string, string | null>, replace = false) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") n.delete(k); else n.set(k, v); }
      return n;
    }, { replace, preventScrollReset: true });

  const indexYears = useMemo(() => Object.entries(index.data?.years ?? {}).filter(([, n]) => n > 0).sort((a, b) => yearSort(a[0], b[0])), [index.data]);
  // `?talk=<id>` narrows the list to the questions asked in one talk (the link on the talk's page). Its questions are in
  // the file of the talk's year, so that year is read even when the address does not name it.
  const talk = sp.get("talk");
  const talkYear = talk ? yearOfTalkId(talk) : null;
  // `?place=<slug>` (a place page's "Questions asked here"): the questions of the talks given there — by the place index's
  // slug, which the talk index gives each talk (a row's own `loc` is a display name and does not always match it).
  const place = sp.get("place");
  // The page opens on every year. `?y=1973` narrows it to one; anything else (also the old `?y=all`) means all years.
  const yParam = sp.get("y");
  const y = yParam && indexYears.some(([k]) => k === yParam) ? yParam : talkYear && indexYears.some(([k]) => k === talkYear) ? talkYear : "all";
  const cat = sp.get("cat");
  // `?who=` is a name as the transcripts spell it, or a person's slug: the slug stands for every spelling of that person
  const whoParam = sp.get("who");
  const who = whoParam ? askerBase(whoParam) : null;
  const urlQ = sp.get("q") ?? "";
  const sort = sp.get("sort") === "-date" ? "-date" : "date";
  const [text, setText] = useState(urlQ);
  useEffect(() => { setText(urlQ); }, [urlQ]);
  const q = useDeferredValue(text);
  /** Another year (or all of them) leaves the one talk: its questions are in one year only. */
  const pickYear = (v: string | null) => set({ y: v, talk: null });

  const lensFrom = lens.from, lensTo = lens.to;
  const lensOn = !!(lensFrom || lensTo);
  const outside = (yr: string) => lensOn && (yr === "unknown" || (!!lensFrom && yr < lensFrom.slice(0, 4)) || (!!lensTo && yr > lensTo.slice(0, 4)));

  // The talk index is read only for `?talk=`: for the talk's title, and because the archive keeps some recordings under
  // two file names — the questions are filed under one of the two, and either address must find them.
  const talks = useQuery({ queryKey: ["index", "lectures.json"], queryFn: () => getJSON<LectureStub[]>(indexUrl("lectures.json")), staleTime: Infinity, gcTime: 30 * 60_000, retry: 1, enabled: !!talk || !!place });
  const places = useQuery({ queryKey: ["index", "places.json"], queryFn: () => getJSON<Place[]>(indexUrl("places.json")), staleTime: Infinity, gcTime: 30 * 60_000, retry: 1, enabled: !!place });
  const placeIds = useMemo(() => (place ? new Set((talks.data ?? []).filter((l) => l.place === place).map((l) => l.id)) : null), [place, talks.data]);
  const placeName = place ? places.data?.find((p) => p.slug === place)?.name ?? place.replace(/-/g, " ") : null;
  const waitingPlace = !!place && !talks.data && !talks.isError;
  const talkStub = useMemo(() => (talk ? talks.data?.find((l) => l.id === talk) : undefined), [talk, talks.data]);
  const talkIds = useMemo(() => {
    if (!talk) return null;
    const ids = new Set([talk]);
    if (talkStub?.dupOf) ids.add(talkStub.dupOf);
    for (const l of talks.data ?? []) if (l.dupOf === talk) ids.add(l.id);
    return ids;
  }, [talk, talkStub, talks.data]);

  /* Which year files are needed, in the order they will be read: the chosen year, or every year (only those the time lens
     can reach), oldest or newest first as the list is ordered — so the top of the list is there first and stays put. */
  const wanted = useMemo(() => {
    const f = lensFrom?.slice(0, 4), t = lensTo?.slice(0, 4);
    const hidden = (yr: string) => !!(f || t) && (yr === "unknown" || (!!f && yr < f) || (!!t && yr > t));
    const ys = indexYears.map(([k]) => k).filter((k) => (y === "all" ? !hidden(k) : k === y));
    const dated = ys.filter((k) => k !== "unknown");
    if (sort === "-date") dated.reverse();
    return [...dated, ...ys.filter((k) => k === "unknown")];
  }, [indexYears, y, sort, lensFrom, lensTo]);
  const [budget, setBudget] = useState(3);
  const shards = useQueries({
    queries: wanted.map((yr, i) => ({
      queryKey: ["index", `qa/${yr}.json`], queryFn: () => getJSON<QaItem[]>(indexUrl(`qa/${yr}.json`)),
      staleTime: Infinity, gcTime: 30 * 60_000, retry: 1, enabled: i < budget,
    })),
  });
  const settled = shards.filter((s) => s.isSuccess || s.isError).length;
  useEffect(() => { if (settled + 3 > budget) setBudget(settled + 3); }, [settled, budget]);
  const shardKey = `${wanted.join(",")}|${shards.map((s) => (s.data ? s.data.length : "-")).join(",")}`;
  const { items, leftOut, listed, perYear } = useMemo(() => {
    const seen = new Set<string>();      // keep the first of any repeated row (same turn id twice)
    const items: QaItem[] = [], leftOut: QaItem[] = [];
    const perYear = new Map<string, number>();
    let listed = 0;
    shards.forEach((s, i) => {
      if (!s.data) return;
      let n = 0;
      for (const row of s.data) {
        if (seen.has(row.id)) continue;
        seen.add(row.id); listed++;
        const it = repair(row);
        // A few index entries are not questions at all: a line of the talk that the transcript split off as a "speaker"
        // ("And another: …"). They are left out — and named under the filters, so that every count can be checked.
        if (isQuestionRow(it)) { items.push(it); n++; } else leftOut.push(it);
      }
      perYear.set(wanted[i], n);
    });
    return { items, leftOut, listed, perYear };
  },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shardKey]);
  const loadingMore = settled < wanted.length;
  const loading = (items.length === 0 && loadingMore) || waitingPlace;
  const failedYears = wanted.filter((_, i) => shards[i]?.isError);
  const failed = wanted.length > 0 && failedYears.length === wanted.length;
  // a year's bar shows the questions listed for it once its file is read, the index's own count until then
  const years = useMemo(() => indexYears.map(([k, n]) => [k, perYear.get(k) ?? n] as [string, number]), [indexYears, perYear]);

  const view = useMemo(() => {
    const terms = fold(q).split(/\s+/).filter(Boolean);
    const lensed = { from: lensFrom, to: lensTo };
    const isAsker = (it: QaItem) => askerBase(it.who) === who || (!!it.whoSlug && it.whoSlug === whoParam);
    const base = items.filter((it) => (!talkIds || talkIds.has(it.lec)) && (!placeIds || placeIds.has(it.lec)) && inLens(it.d, lensed) && (terms.length === 0 || terms.every((t) => hayOf(it).includes(t))));
    const cats = new Map<string, number>(), askers = new Map<string, number>(), spellings = new Map<string, number>();
    let slug: string | null = null;
    for (const it of base) {
      const w = askerBase(it.who);
      const mine = !!who && isAsker(it);
      if (!who || mine) cats.set(it.cat, (cats.get(it.cat) ?? 0) + 1);
      if (!cat || it.cat === cat) askers.set(w, (askers.get(w) ?? 0) + 1);
      if (mine && it.whoSlug) { if (!slug) slug = it.whoSlug; if (it.whoSlug === whoParam) spellings.set(w, (spellings.get(w) ?? 0) + 1); }
    }
    const rows = base.filter((it) => (!cat || it.cat === cat) && (!who || isAsker(it))).sort(sort === "-date" ? newest : oldest);
    return {
      rows, cats: [...cats].sort(catOrder), askers: [...askers].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
      /** the person a slug in `?who=` stands for, under the spelling most of their questions carry; null when `?who=` is a name */
      person: [...spellings].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null,
      /** the person page of the chosen asker, when there is one: it travels to the Question atlas */
      slug,
    };
  }, [items, q, cat, who, whoParam, talkIds, placeIds, sort, lensFrom, lensTo]);
  const rows = view.rows;

  /* progressive wall */
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => { setLimit(PAGE); }, [y, q, cat, who, talk, place, sort]);
  const wallRef = useRef<HTMLDivElement>(null);
  const ncol = useColumns(wallRef, !!index.data);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setLimit((l) => l + PAGE); }, { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [rows.length > limit, ncol, !!index.data]);
  const columns = useMemo(() => {
    const cols: QaItem[][] = Array.from({ length: ncol }, () => []);
    const hts = new Array<number>(ncol).fill(0);
    for (const it of rows.slice(0, limit)) {
      let k = 0;
      for (let i = 1; i < ncol; i++) if (hts[i] < hts[k] - 1) k = i;
      cols[k].push(it);
      hts[k] += 150 + Math.min(6, Math.ceil(it.q.length / 46)) * 28 + Math.min(5, Math.ceil(it.a.length / 50)) * 28;
    }
    return cols;
  }, [rows, limit, ncol]);

  /* random question — drawn only from the questions the filters and the time lens leave; when they leave none, none is drawn */
  const [picked, setPick] = useState<QaItem | null>(null);
  const rowIds = useMemo(() => new Set(rows.map((it) => it.id)), [rows]);
  const pick = picked && rowIds.has(picked.id) ? picked : null;       // a draw never outlives the filter it was drawn under
  const spotRef = useRef<HTMLDivElement>(null);
  const random = (scroll: boolean) => {
    const good = rows.filter((it) => it.q.includes("?") && it.q.length > 30 && it.a.length > 140);
    const pool = good.length > 5 ? good : rows;
    if (!pool.length) return;
    let next = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && next.id === pick?.id) next = pool[(pool.indexOf(next) + 1) % pool.length];
    setPick(next);
    if (scroll) spotRef.current?.scrollIntoView({ behavior: reduce ? "instant" : "smooth", block: "center" });
  };
  const filtered = !!(cat || who || urlQ || talk || place);

  /* The occasion chips keep their places while the year files arrive: the five named kinds of talk stand from the first
     paint (at 0, and dimmed, until a question of that kind is read), the smaller occasions join after them. */
  const catChips = useMemo(() => {
    const n = new Map(view.cats);
    const out = NAMED_KINDS.map<[string, number]>((g) => [g, n.get(g) ?? 0]);
    for (const c of view.cats) if (catGroup(c[0]) === "other") out.push(c);
    if (cat && !out.some(([c]) => c === cat)) out.push([cat, 0]);
    return out;
  }, [view.cats, cat]);

  if (index.isLoading) return <Holding label="Gathering the questions…" />;
  if (index.isError || !index.data) {
    return <Page wide><PageHeader eyebrow={EYEBROW} title={TITLE} /><ErrorState error={index.error ?? "The Q&A index is not available yet."} /></Page>;
  }
  // the names are ranked by their number of questions, which is only final once every year is read: until then the
  // row waits, so that no chip changes place under the reader's hand
  const askerTop = loadingMore ? [] : view.askers.slice(0, 10);
  const bySlug = !!view.person;       // `?who=` is a person's slug
  const whoName = !who ? null : view.person ?? (loadingMore && whoParam && looksLikeSlug(whoParam) ? "One person" : askerLabel(who).name);
  const whoInTop = !bySlug && askerTop.some(([w]) => w === who);
  const talkName = !talk ? null : talkStub ? `${talkStub.t} · ${talkDateLabel(talkStub, "short")}${talkStub.loc ? `, ${talkStub.loc}` : ""}` : talk.replace(/_/g, " ");
  const chip = "chip shrink-0 !py-1 transition-colors max-sm:min-h-11 max-sm:!px-3";
  const chipOff = "hover:border-faint hover:text-ink";
  const field = "h-10 rounded-full border border-line bg-surface text-sm text-ink max-sm:h-11";

  return (
    <Page wide>
      <PageHeader
        eyebrow={EYEBROW}
        title={TITLE}
        lede={<>Reporters, professors, parents, sceptics and disciples: the questions put to him between 1966 and 1977, each with the start of his answer and a way back into the conversation it came from.</>}
        actions={
          <button type="button" onClick={() => random(true)} disabled={!rows.length} className="btn btn-primary max-sm:h-11"
            title={rows.length ? `Draw one of the ${nf(rows.length)} ${rows.length === 1 ? "question" : "questions"} listed below` : loading ? "Loading the questions…" : `No question matches${filtered ? " these filters" : ""}${lensOn ? `${filtered ? " and" : ""} the time lens` : ""}`}>
            <Dices className="size-4" aria-hidden />Random question
          </button>
        }
      />
      {/* this list and its two sister lists: what each one is, and the way across (talk, year, kind of talk, person and search words go along) */}
      {/* the atlas files a recording kept twice under its first file (`dupOf`): the talk goes across under that id */}
      <QuestionSwitch here="qa" carry={{ y: y === "all" ? null : y, q: urlQ, cat, who: view.slug, talk: talkStub?.dupOf ?? talk }} className="-mt-2 mb-5" />

      {/* the site-wide time lens (already applied in `view`) is announced once, above the year picker and the wall; when
          the chosen year lies outside it, the same notice says so and offers to move or clear the lens */}
      <LensNotice className="mb-4" year={y} />
      <section className="card relative overflow-hidden p-4 sm:p-5" aria-labelledby="qa-years">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h2 id="qa-years" className="h-card">Questions per year</h2>
            <p className="mt-0.5 text-xs text-muted">Choose a year to read it alone; choose it again for every year.{lensOn ? " The bars count whole years; the time lens narrows the list below." : ""}</p>
          </div>
          <button type="button" aria-pressed={y === "all"} onClick={() => pickYear(null)} className={cn("tab shrink-0 border max-sm:min-h-11", y === "all" ? "is-active border-accent/40" : "border-line")}>All years</button>
        </div>
        <YearBars years={years} value={y} onPick={(v) => pickYear(v === "all" ? null : v)} outside={outside} />
        {loadingMore && <div aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-line"><div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${(settled / Math.max(1, wanted.length)) * 100}%` }} /></div>}
      </section>

      <div className="sticky top-14 z-20 -mx-4 mt-5 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
          <label className="relative min-w-0 flex-1 basis-44">
            <span className="sr-only">Search questions and answers</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
            <input type="search" value={text} onChange={(e) => { setText(e.target.value); set({ q: e.target.value }, true); }}
              placeholder={talk ? "Search the questions of this talk…" : placeName ? `Search the questions asked in ${placeName}…` : y === "all" ? "Search every question: “soul”, “why Kṛṣṇa”, “death”…" : `Search the questions of ${yearName(y)}…`}
              className={cn(field, "w-full pl-10 pr-9 placeholder:text-faint focus:border-accent focus:outline-none [&::-webkit-search-cancel-button]:hidden")} />
            {text && <button type="button" aria-label="Clear search" onClick={() => { setText(""); set({ q: null }); }} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink"><X className="size-3.5" /></button>}
          </label>
          <label className={cn(field, "flex shrink-0 items-center px-3", PILL_FOCUS)}>
            <span className="sr-only">Order</span>
            <select value={sort} onChange={(e) => set({ sort: e.target.value === "date" ? null : e.target.value })} className="h-full bg-transparent text-sm text-ink focus:outline-none">
              <option value="date" className="bg-surface text-ink">Oldest first</option><option value="-date" className="bg-surface text-ink">Newest first</option>
            </select>
          </label>
          {/* the tally keeps its width while the number grows, so that the search box and the menu beside it stay where they are */}
          <Tally n={rows.length} noun="question" className="max-sm:basis-full sm:ml-auto sm:min-w-[12.5rem] sm:whitespace-nowrap sm:text-right">
            {talk ? <> in this talk</> : <>{placeName && <> asked in {placeName}</>}{y !== "all" && <> of {yearName(y)}</>}</>}
          </Tally>
        </div>
      </div>

      {/* Every row here keeps one height from the first paint to the last year file: the rows are one line high and
          scroll sideways when they are full, and the line under them is kept free for the note it may carry. Nothing
          above the questions grows while they are being read. */}
      <div className="mt-3 space-y-2">
        {talk && (
          <FacetRow label="Talk" className={ONE_LINE_ROW}>
            <button type="button" aria-pressed onClick={() => set({ talk: null })} title="Show the questions of every talk again" className={cn(chip, CHIP_ON, "min-w-0 !shrink")}>
              <span className="truncate">{talkName}</span><X className="size-3 shrink-0" aria-hidden /><span className="sr-only">(remove)</span>
            </button>
            <Link to={to.lecture(talk)} className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-accent hover:underline max-sm:min-h-11">Open the talk<ArrowRight className="size-3.5" aria-hidden /></Link>
          </FacetRow>
        )}
        {place && (
          <FacetRow label="Place" className={ONE_LINE_ROW}>
            <button type="button" aria-pressed onClick={() => set({ place: null })} title="Show the questions of every place again" className={cn(chip, CHIP_ON, "min-w-0 !shrink")}>
              <span className="truncate">{placeName}</span><X className="size-3 shrink-0" aria-hidden /><span className="sr-only">(remove)</span>
            </button>
            <Link to={to.place(place)} className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-accent hover:underline max-sm:min-h-11">Open the place<ArrowRight className="size-3.5" aria-hidden /></Link>
          </FacetRow>
        )}
        {/* on a phone the bars above are too narrow to aim at: the same years as chips of full size */}
        <FacetRow label="Year" className={cn(ONE_LINE_ROW, "sm:hidden")}>
          {years.map(([yr, n]) => (
            <button key={yr} type="button" aria-pressed={y === yr} onClick={() => pickYear(y === yr ? null : yr)} className={cn(chip, y === yr ? CHIP_ON : chipOff, outside(yr) && y !== yr && "opacity-40")}>
              {yearName(yr)}<span className={cn("tabular-nums", y !== yr && "text-faint")}>{nf(n)}</span>
            </button>
          ))}
        </FacetRow>
        <FacetRow label="Occasion" className={ONE_LINE_ROW}>
          {catChips.map(([c, n]) => (
            <button key={c} type="button" aria-pressed={cat === c} disabled={!n && cat !== c} onClick={() => set({ cat: cat === c ? null : c })} className={cn(chip, cat === c ? CHIP_ON : chipOff, !n && cat !== c && "opacity-40")}>
              <span className="size-2 rounded-full" style={{ background: talkKindColor(c) }} aria-hidden />{catLabel(c)}<span className={cn("tabular-nums", cat !== c && "text-faint")}>{nf(n)}</span>
            </button>
          ))}
        </FacetRow>
        <FacetRow label="Asked by" className={ONE_LINE_ROW}>
          {who && !whoInTop && (
            <button type="button" aria-pressed onClick={() => set({ who: null })} className={cn(chip, CHIP_ON)}>{whoName}<X className="size-3" aria-hidden /><span className="sr-only">(remove)</span></button>
          )}
          {loadingMore && <span className="shrink-0 whitespace-nowrap text-xs text-faint">Reading year {Math.min(wanted.length, settled + 1)} of {wanted.length}: the names follow when every year is read.</span>}
          {!loadingMore && view.askers.length > askerTop.length && (
            <label className={cn(chip, "!py-0 !pr-1", PILL_FOCUS)}>
              <span className="sr-only">Everyone who asked</span>
              <select value={!bySlug && who ? who : ""} onChange={(e) => set({ who: e.target.value || null })} className="h-6 max-w-40 bg-transparent text-xs text-ink focus:outline-none max-sm:h-11">
                <option value="" className="bg-surface text-ink">All {nf(view.askers.length)} names…</option>
                {view.askers.slice(0, 600).map(([w, n]) => <option key={w} value={w} className="bg-surface text-ink">{askerLabel(w).label ? `${askerLabel(w).name} — “${w}”` : w || "Unnamed"} ({n})</option>)}
              </select>
            </label>
          )}
          {askerTop.map(([w, n]) => {
            const on = !bySlug && who === w;
            return (
              <button key={w} type="button" aria-pressed={on} onClick={() => set({ who: on ? null : w })} className={cn(chip, on ? CHIP_ON : chipOff)}>
                {askerLabel(w).name}<span className={cn("tabular-nums", !on && "text-faint")}>{nf(n)}</span>
              </button>
            );
          })}
        </FacetRow>
        {(filtered || (y !== "all" && !!text && !talk)) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted">
            {filtered && <button type="button" onClick={() => { setText(""); set({ q: null, cat: null, who: null, talk: null, place: null }); }} className="inline-flex items-center gap-1 text-accent hover:underline max-sm:min-h-11"><X className="size-3" aria-hidden />Clear filters</button>}
            {y !== "all" && text && !talk && <button type="button" onClick={() => set({ y: null })} className="text-accent hover:underline max-sm:min-h-11">Search every year instead of {yearName(y)} alone</button>}
          </div>
        )}
        {failedYears.length > 0 && !failed && (
          <p role="alert" className="pt-1 text-xs text-muted">
            The questions of {failedYears.map(yearName).join(", ")} could not be loaded and are missing from this list.{" "}
            <button type="button" onClick={() => shards.forEach((s) => { if (s.isError) void s.refetch(); })} className="text-accent hover:underline">Try again</button>
          </p>
        )}
        {/* why the list can be shorter than the index: the entries that are not questions, each one named. The note is
            known only when the year that holds such an entry has been read; its line is kept free from the start. */}
        <div className="min-h-7 pt-1 text-xs text-muted max-sm:min-h-14">
          {leftOut.length > 0 && (
            <details>
              <summary className="cursor-pointer select-none hover:text-ink max-sm:py-3">
                The index lists {nf(listed)} entries {y === "all" ? (loadingMore ? "so far" : lensOn ? "for the years of the time lens" : "in all") : `for ${yearName(y)}`}; {nf(leftOut.length)} {leftOut.length === 1 ? "is" : "are"} not {leftOut.length === 1 ? "a question" : "questions"} and {leftOut.length === 1 ? "is" : "are"} left out.
              </summary>
              <ul className="mt-2 space-y-1.5 border-l border-line pl-3">
                {leftOut.map((it) => (
                  <li key={it.id}>
                    A line of the talk that the transcript marks as a turn by “{it.who}”: <span className="font-serif text-[0.95rem] text-ink/90">“{it.q.length > 110 ? `${it.q.slice(0, 110).trimEnd()}…` : it.q}”</span>{" "}
                    <Link to={to.lecture(it.lec, it.seg)} className="whitespace-nowrap text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">See it in the talk →</Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>

      <div ref={spotRef} className="scroll-mt-32">
        <AnimatePresence mode="wait">
          {pick && (
            <motion.div key={pick.id} initial={{ opacity: 0, y: 14, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }} className="mt-6">
              <div className="mb-2 flex items-center gap-3 font-sans text-xs text-muted">
                <span className="label">Drawn at random</span><span>from the {nf(rows.length)} {rows.length === 1 ? "question" : "questions"} listed</span><span className="h-px flex-1 bg-line" />
                <button type="button" onClick={() => random(false)} className="inline-flex items-center gap-1 py-1 hover:text-accent max-sm:min-h-11"><Dices className="size-3.5" aria-hidden />Another</button>
                <button type="button" aria-label="Dismiss" onClick={() => setPick(null)} className="grid size-7 place-items-center rounded-full hover:text-ink max-sm:size-11"><X className="size-3.5" /></button>
              </div>
              <QaCard it={pick} featured />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div ref={wallRef} className="mt-4">
        {loading && <TallLoading label="Loading questions…" />}
        {failed && <ErrorState error={shards.find((s) => s.isError)?.error ?? "The questions could not be loaded."} onRetry={() => shards.forEach((s) => { if (s.isError) void s.refetch(); })} />}
        {!loading && !failed && rows.length === 0 && (
          <Empty>
            No questions match{filtered ? " these filters" : ""}{lensOn ? `${filtered ? "," : ""} within the time lens` : ""}{loadingMore ? " yet: the other years are still being read" : ""}.
            {y !== "all" && outside(y) ? ` ${yearName(y)} lies outside the lens.` : ""}
          </Empty>
        )}
        <div className="grid items-start gap-4" style={{ gridTemplateColumns: `repeat(${ncol}, minmax(0, 1fr))` }}>
          {columns.map((colItems, i) => (
            <div key={i} className="flex min-w-0 flex-col gap-4">
              {colItems.map((it) => <QaCard key={it.id} it={it} />)}
            </div>
          ))}
        </div>
        {rows.length > limit && <div ref={sentinel} className="py-8 text-center text-sm text-faint">Showing {nf(limit)} of {nf(rows.length)}. Keep scrolling for more.</div>}
      </div>
    </Page>
  );
}

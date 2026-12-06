/* /knowledge/asked — the Question atlas: every question put to Śrīla Prabhupāda in the recorded talks, as the
   knowledge layer lists them. Five small charts that are also filters, and a virtualised list that links every item to
   its exchange in the transcript. The wording and the answer points are the extraction's notes, never quotations.
   How they were made is said by <KgNotice/> alone (design ruling R8): no second description of the method here. */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { MessageCircleQuestion, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { kgTo, useKgAsked, useKgAskedAll, useKgAskedIndex, type KgAskedIndex } from "@/lib/kg";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { QuestionSwitch } from "@/features/lectures/QuestionSwitch";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { CAT_GROUPS, TALK_KIND_COLOR, catGroup } from "@/features/lectures/lib";
import { Tally } from "@/features/letters/parts";
import { KgPreparing, Section, Skeleton, labelOf, useMedia } from "../atlas/shared";
import { AskedList } from "./AskedList";
import { AnswerLegend, BarList, YearStack, type BarRow } from "./charts";
import { OWN, UNNAMED, UNRECORDED, anyFilter, itemOf, kindOfTalkLabel, readFilters, typeGroupsOf, typeLabel, typeTotals, useCounts, useFacets, type Counts, type FacetState, type FilterKey, type Filters, type Person, type Table } from "./data";
import { ChartCard, useSeen } from "./viz";

type Patch = Partial<Record<FilterKey | "sort", string | null>>;
const pressable = "tab border border-line px-2.5 py-1 text-xs max-md:min-h-11";

/* ------------------------------------------------------------------ small parts */
/** "Reading the year files" — shown where a chart waits for the two facets that only the year files carry. */
function Reading({ state, what }: { state: FacetState; what: string }) {
  if (state.error) {
    return (
      <div role="alert" className="py-6 text-sm text-muted">
        <p>{what} could not be read from the year files.</p>
        <button type="button" onClick={state.retry} className="btn btn-sm mt-3">Try again</button>
      </div>
    );
  }
  const p = state.total ? state.done / state.total : 0;
  return (
    <div role="status" className="py-6 text-sm text-muted">
      <p>Reading {what.toLowerCase()} from the year files · <span className="tabular-nums">{state.done} of {state.total}</span></p>
      <div aria-hidden className="mt-3 h-1 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-[var(--c-lectures)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.max(4, p * 100)}%` }} /></div>
    </div>
  );
}

/** A group of name-and-figure buttons behind a "show all" line (the tail of a ranked chart). */
function Tail({ summary, items, selected, onPick }: { summary: string; items: { key: string; label: string; n: number }[]; selected: string | null; onPick: (key: string) => void }) {
  if (!items.length) return null;
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer select-none rounded py-1 text-accent hover:underline max-md:py-3">{summary}</summary>
      <div className="scrollbar-thin mt-2 flex max-h-60 flex-wrap gap-1.5 overflow-y-auto pb-1 pr-1">
        {items.map((it) => (
          <button key={it.key} type="button" aria-pressed={selected === it.key} onClick={() => onPick(it.key)} className={cn(pressable, selected === it.key && "is-active border-accent/40")}>
            {it.label}<span className={cn("tabular-nums", selected !== it.key && "text-faint")}>{nf(it.n)}</span>
          </button>
        ))}
      </div>
    </details>
  );
}

/** The chart a phone showed when the reader left each history entry: Back from a talk shows it again, so the page
    above the list has the same height and the browser lands on the same question. */
const chartOfEntry = new Map<string, ChartId>();

const CHARTS = [["year", "Years"], ["type", "Question"], ["cat", "Talk"], ["tag", "Themes"], ["who", "Asker"]] as const;
type ChartId = (typeof CHARTS)[number][0];
/** On a phone the atlas shows one chart at a time; this is its switch (a tab list, arrow keys included). */
function ChartTabs({ value, onChange, marked }: { value: ChartId; onChange: (v: ChartId) => void; marked: Set<ChartId> }) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = CHARTS.findIndex(([id]) => id === value);
    const next = CHARTS[(i + (e.key === "ArrowRight" ? 1 : CHARTS.length - 1)) % CHARTS.length][0];
    onChange(next);
    (e.currentTarget.querySelector(`[data-tab="${next}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <div role="tablist" aria-label="Charts of the atlas" onKeyDown={onKey} className="scrollbar-thin -mx-1 mb-3 flex items-center gap-1 overflow-x-auto px-1 pb-1">
      {CHARTS.map(([id, label]) => (
        <button key={id} type="button" role="tab" data-tab={id} id={`atlas-tab-${id}`} aria-selected={value === id} aria-controls="atlas-panel" tabIndex={value === id ? 0 : -1} onClick={() => onChange(id)}
          className="tab min-h-11 shrink-0 px-2.5">
          {label}{marked.has(id) && <span aria-label="filter set" className="size-1.5 rounded-full bg-accent" />}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ the page */
export default function AskedPage() {
  // the index and the compact table stay in memory for half an hour, so that coming back from a talk finds the list where it was
  const qc = useQueryClient();
  useMemo(() => { for (const p of ["asked/index.json", "asked/all.json"]) qc.setQueryDefaults(["kg", p], { gcTime: 30 * 60_000 }); }, [qc]);
  const index = useKgAskedIndex();
  const all = useKgAskedAll();
  const lens = useLensFilter();
  const [sp, setSp] = useSearchParams();
  const filters = useMemo(() => readFilters(sp), [sp]);
  const sig = sp.toString();

  /** Discrete choices add a history entry (Back undoes them); typing replaces the current one. */
  const set = useCallback((patch: Patch, replace = false) => {
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") n.delete(k); else n.set(k, v); }
      return n;
    }, { replace, preventScrollReset: true });
  }, [setSp]);
  const toggle = useCallback((key: FilterKey, value: string, current: string | null) => set({ [key]: current === value ? null : value }), [set]);

  // search box: local text, written to the URL a moment after the last keystroke
  const [text, setText] = useState(filters.q);
  const written = useRef(filters.q);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => { if (filters.q !== written.current) { written.current = filters.q; setText(filters.q); } }, [filters.q]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onText = (v: string) => {
    setText(v);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { written.current = v.trim() ? v : ""; set({ q: v.trim() ? v : null }, true); }, 220);
  };
  const dropText = () => { window.clearTimeout(timer.current); setText(""); written.current = ""; };
  const remove = (key: FilterKey) => { if (key === "q") dropText(); set({ [key]: null }); };
  const clearAll = () => { dropText(); set({ y: null, type: null, cat: null, tag: null, who: null, ans: null, q: null, talk: null }); };

  // the kind of question and the asker: two columns of the table when the generator has written them (nothing more is
  // read); otherwise they are only in the year files, which are read once one of their charts is near or a filter needs them
  const [near, setNear] = useState(false);
  const onNear = useCallback(() => setNear(true), []);
  const facets = useFacets(all.data, index.data, near || !!filters.type || !!filters.who);
  const res = useCounts(all.data, index.data, facets.facets, filters, lens);
  const talkTitle = useTalkTitle(res?.table, filters.talk);
  const desktop = useMedia("(min-width: 768px)");
  const { key: entry } = useLocation();
  const [chart, setChart] = useState<ChartId>(() => chartOfEntry.get(entry) ?? "year");
  const leaving = useRef({ entry, chart }); leaving.current = { entry, chart };
  useEffect(() => () => { chartOfEntry.set(leaving.current.entry, leaving.current.chart); }, []);

  const head = (
    <>
      <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Question atlas" }]} eyebrow="Knowledge layer" title="Question atlas"
        lede={index.data
          ? <>The questions put to Śrīla Prabhupāda in the recorded talks, {yearSpan(index.data)}: {nf(index.data.total)} questions from {nf(index.data.talks)} talks, as the knowledge layer lists them. The wording of each question and the points of each answer are notes, not quotations, and the list also holds some questions he himself put to those present{index.data.own ? <> ({nf(index.data.own)} of them are marked as his own)</> : null} — use the charts to narrow the list, then read the exchange itself in the talk.</>
          : <>The questions put to Śrīla Prabhupāda in the recorded talks, as the knowledge layer lists them. The wording of each question and the points of each answer are notes, not quotations.</>}
        actions={<Link to={to.qa()} className="btn max-sm:h-11"><MessageCircleQuestion aria-hidden className="size-4" />Questions people asked</Link>} />
      <KgNotice className="mb-6" />
      {/* the three lists of questions, told apart; year, kind of talk, person and search words go along (talks-ui, A10b-16) */}
      <QuestionSwitch here="atlas" carry={{ y: filters.y, q: filters.q, cat: filters.cat, who: filters.who, talk: filters.talk }} className="mb-6" />
    </>
  );

  // "being prepared" only when the file is not there; any other failure is a failure and can be tried again (review finding A9a-14)
  if (index.isError) {
    return (
      <Page wide className="pb-14">{head}
        {/^404\b/.test(String((index.error as Error | null)?.message ?? "")) ? <KgPreparing what="The Question atlas" />
          : <ErrorState error={index.error} title="The Question atlas could not be opened." onRetry={() => void index.refetch()} />}
      </Page>
    );
  }
  if (!index.data) return <Page wide className="pb-14">{head}<Loading label="Gathering the questions…" /></Page>;
  const ix = index.data;

  const active = anyFilter(filters);
  // `?talk=` alone (a talk page's link): the knowledge layer has no question for about one talk in twenty that has some
  // on Q&A — say so and lead there, rather than "no match" (talks-ui, A10b-08)
  const talkAlone = !!filters.talk && !anyFilter({ ...filters, talk: null }) && !lens.active;
  const counts = res?.counts;
  const total = counts ? counts.matches.length : 0;

  return (
    <Page wide className="pb-14">
      {head}
      <Stats ix={ix} />
      <LensBanner className="mt-6" />

      <Section title="The atlas" hint="Every bar is a filter: press one to narrow the list below, press it again to clear it." className="!mt-8">
        {all.isError ? <ErrorState error={all.error} title="The table of questions could not be loaded." onRetry={() => void all.refetch()} />
          : !counts ? <AtlasSkeleton />
          : <Atlas ix={ix} counts={counts} filters={filters} facets={facets} lensOn={lens.active} toggle={toggle} desktop={desktop} chart={chart} setChart={setChart} onNear={onNear} tags={res!.table.tags} />}
      </Section>

      <h2 className="sr-only">The questions</h2>
      <div className="z-30 -mx-4 mt-6 border-y border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 md:sticky md:top-14">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
          <label className="relative min-w-0 flex-1 basis-56">
            <span className="sr-only">Search the wording of the questions</span>
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input type="search" value={text} onChange={(e) => onText(e.target.value)} placeholder="Search the wording: “soul”, “krsna”, “why”…" autoComplete="off" spellCheck={false}
              className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-9 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none max-sm:h-11 max-sm:pr-11 [&::-webkit-search-cancel-button]:hidden" />
            {/* 44 × 44 px on a phone (design rule R12), 32 px beside a pointer */}
            {text && <button type="button" aria-label="Clear the search" onClick={() => { dropText(); set({ q: null }, true); }} className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink sm:right-1.5 sm:size-8"><X className="size-3.5" /></button>}
          </label>
          <label className="flex h-10 shrink-0 items-center rounded-full border border-line bg-surface px-3 text-sm text-ink focus-within:border-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring max-sm:h-11">
            <span className="sr-only">Order of the list</span>
            <select value={filters.sort} onChange={(e) => set({ sort: e.target.value === "date" ? null : e.target.value })} className="h-full bg-transparent text-sm text-ink focus:outline-none">
              <option value="date" className="bg-surface text-ink">Oldest first</option><option value="-date" className="bg-surface text-ink">Newest first</option>
            </select>
          </label>
          {counts && !counts.pending
            ? <Tally n={total} noun="question" of={active || lens.active ? ix.total : null} className="max-sm:basis-full sm:ml-auto">{!active && !lens.active ? <>, by date</> : null}</Tally>
            : <p role="status" className="min-w-0 text-sm text-muted max-sm:basis-full sm:ml-auto">{all.isError ? "—" : "Counting…"}</p>}
        </div>
        {active && <ActiveFilters filters={filters} people={facets.facets?.people} talkTitle={talkTitle} onRemove={remove} onClear={clearAll} />}
      </div>

      <div className="mt-4">
        {/* the notice once more where the answer points are, a long way below the head of the page (R8: this wording only) */}
        {!all.isError && res && !res.counts.pending && total > 0 && <KgNotice compact className="mb-3 w-fit" />}
        {all.isError ? null
          : !res ? <Loading label="Loading the questions…" />
          : res.counts.pending ? (facets.error
            ? <ErrorState error={facets.error} title="The year files could not be read, so this filter cannot be applied." onRetry={facets.retry} />
            : <Loading label={`Reading the year files · ${facets.done} of ${facets.total}`} />)
          : total === 0 ? (
            <Empty icon={<MessageCircleQuestion />} title={talkAlone ? "The knowledge layer lists no question of this talk" : "No question matches these filters"}
              action={active ? <button type="button" onClick={clearAll} className="btn">Clear all</button> : undefined}>
              {lens.active ? <>The time lens ({lens.label}) narrows this list as well; it is set in the header.</>
                : talkAlone ? <>The questions asked in it, in the exact words of the talk, are on <Link to={`${to.qa()}?${new URLSearchParams({ talk: filters.talk! })}`} className="text-accent hover:underline">Questions people asked Śrīla Prabhupāda</Link>.</>
                : active ? <>Remove a filter, or clear them all, to see more.</> : <>The table of questions is empty.</>}
            </Empty>
          ) : <AskedList table={res.table} matches={res.counts.matches} sig={`${sig}|${lens.from}|${lens.to}`} />}
      </div>
    </Page>
  );
}

const yearSpan = (ix: KgAskedIndex) => {
  const ys = Object.keys(ix.byYear).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  return ys.length ? (ys[0] === ys[ys.length - 1] ? String(ys[0]) : `${ys[0]}–${ys[ys.length - 1]}`) : "";
};
const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "0%");

function Stats({ ix }: { ix: KgAskedIndex }) {
  const own = ix.own ?? 0, unnamed = ix.named - ix.withPerson, unrecorded = ix.total - ix.named - own;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Questions" value={nf(ix.total)} sub={`${yearSpan(ix)} · in ${nf(ix.talks)} talks`} tone="lectures" />
      <Stat label="Answer point extracted" value={nf(ix.answered)} sub={`${share(ix.answered, ix.total)} of the questions`} />
      <Stat label="No answer point extracted" value={nf(ix.unanswered)} sub="read the exchange in the talk" />
      <Stat label="Asked by a named person" value={nf(ix.withPerson)} sub={`${nf(unnamed)} not named · ${nf(unrecorded)} not recorded${own ? ` · ${nf(own)} his own` : ""}`} />
    </div>
  );
}

function AtlasSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <Skeleton className="h-[330px] rounded-2xl md:col-span-2 lg:col-span-1" /><Skeleton className="h-[330px] rounded-2xl max-md:hidden" /><Skeleton className="h-[330px] rounded-2xl max-md:hidden" />
    </div>
  );
}

/* ------------------------------------------------------------------ the five charts */
function Atlas({ ix, counts, filters, facets, lensOn, toggle, desktop, chart, setChart, onNear, tags }: {
  ix: KgAskedIndex; counts: Counts; filters: Filters; facets: FacetState; lensOn: boolean; toggle: (key: FilterKey, value: string, current: string | null) => void;
  desktop: boolean; chart: ChartId; setChart: (c: ChartId) => void; onNear: () => void; tags: string[];
}) {
  const groups = typeGroupsOf(ix);
  const narrowed = anyFilter(filters) || lensOn;
  const topN = desktop ? 12 : 8;
  /* his own questions (a reviewed list): a group of their own under "Who asked" when the data marks them */
  const ownTotal = ix.own ?? 0;

  /* kind of question — from the index while nothing narrows the list, from the year files otherwise */
  const typeN = counts.type ?? (!narrowed ? typeTotals(ix) : null);
  const typeRows: BarRow[] | null = typeN && groups.keys.map((k, i) => ({ key: k, label: typeLabel(k), value: typeN[i] }));

  /* kind of talk — fixed order (largest first over the whole table, "other occasions" last), the site's colour for each kind */
  const catRows = useMemo<BarRow[]>(() => {
    const whole = CAT_GROUPS.map(() => 0);
    for (const [c, n] of Object.entries(ix.byCat)) whole[CAT_GROUPS.indexOf(catGroup(c))] += n;
    const order = CAT_GROUPS.map((g, i) => ({ g, i })).filter(({ i }) => whole[i] > 0).sort((a, b) => (a.g === "other" ? 1 : b.g === "other" ? -1 : whole[b.i] - whole[a.i]));
    return order.map(({ g, i }) => ({ key: g, label: kindOfTalkLabel(g), value: counts.cat[i], color: TALK_KIND_COLOR[g] }));
  }, [ix, counts.cat]);

  /* themes — ranked by the current selection; the chosen theme always stays in view */
  const themes = useMemo(() => {
    const ranked = tags.map((tag, i) => ({ key: tag, label: labelOf(tag), n: counts.tag[i], i })).sort((a, b) => b.n - a.n || a.i - b.i);
    const top = ranked.slice(0, topN);
    if (filters.tag && !top.some((r) => r.key === filters.tag)) { const sel = ranked.find((r) => r.key === filters.tag); if (sel) top.push(sel); }
    return { top: top.map<BarRow>((r) => ({ key: r.key, label: r.label, value: r.n })), rest: ranked.filter((r) => !top.includes(r) && r.n > 0), all: ranked.length };
  }, [tags, counts.tag, filters.tag, topN]);

  /* who asked — named people ranked by the current selection; the two groups without a name are listed under the bars */
  const who = useMemo(() => {
    const people = facets.facets?.people, n = counts.people;
    if (!people || !n) return null;
    const ranked = people.map((p, i) => ({ p, n: n[i] })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n || b.p.n - a.p.n);
    const top = ranked.slice(0, topN);
    if (filters.who && filters.who !== UNNAMED && filters.who !== UNRECORDED && filters.who !== OWN && !top.some((r) => r.p.slug === filters.who)) {
      const i = facets.facets!.slugIndex.get(filters.who);
      if (i !== undefined) top.push({ p: people[i], n: n[i] });
    }
    const row = ({ p, n: k }: { p: Person; n: number }): BarRow => ({ key: p.slug, label: p.name, value: k, hint: k !== p.n ? <>{nf(p.n)} questions in the whole table</> : undefined });
    return { top: top.map(row), rest: ranked.filter((r) => !top.includes(r)).map((r) => ({ key: r.p.slug, label: r.p.name, n: r.n })), named: ranked.length };
  }, [facets.facets, counts.people, filters.who, topN]);

  const [typeRef, typeSeen] = useSeen<HTMLDivElement>();
  const [whoRef, whoSeen] = useSeen<HTMLDivElement>();
  const needTypes = typeSeen && narrowed;
  useEffect(() => { if (whoSeen || needTypes) onNear(); }, [whoSeen, needTypes, onNear]);

  /* on a phone the columns of the year chart are narrower than a finger: the same choice as a 44 px control (design rule R12) */
  const pickYear = (v: string) => { if (v) toggle("y", v, null); else if (filters.y != null) toggle("y", String(filters.y), String(filters.y)); };
  const yearSelect = desktop ? undefined : (
    <label className="flex h-11 items-center rounded-full border border-line bg-surface px-3 text-sm text-ink focus-within:border-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring">
      <span className="sr-only">Show only the questions of one year</span>
      <select value={filters.y ?? ""} onChange={(e) => pickYear(e.target.value)} className="h-full bg-transparent text-sm text-ink focus:outline-none">
        <option value="" className="bg-surface text-ink">All years</option>
        {counts.years.map((yr, i) => <option key={yr} value={yr} className="bg-surface text-ink">{yr} · {nf(counts.yearYes[i] + counts.yearNo[i])}</option>)}
      </select>
    </label>
  );
  const year = (
    <ChartCard title="Questions per year" unit="Questions asked in the talks of each year; the outlined part has no answer point extracted" actions={yearSelect} className="md:col-span-2 lg:col-span-1">
      <YearStack years={counts.years} yes={counts.yearYes} no={counts.yearNo} year={filters.y} ans={filters.ans} onYear={(y) => toggle("y", String(y), filters.y == null ? null : String(filters.y))} height={desktop ? 224 : 200} />
      <AnswerLegend yes={counts.yes} no={counts.no} ans={filters.ans} onAns={(v) => toggle("ans", String(v), filters.ans == null ? null : String(filters.ans))} />
    </ChartCard>
  );
  const type = (
    <ChartCard title="Kind of question" unit="Questions of each kind, as the extraction classed them">
      <div ref={typeRef}>
        {typeRows ? <BarList rows={typeRows} selected={filters.type} onPick={(k) => toggle("type", k, filters.type)} unit="questions" label="Kind of question. Choose one to show only its questions" />
          : <Reading state={facets} what="The kinds of question" />}
      </div>
    </ChartCard>
  );
  const cat = (
    <ChartCard title="Kind of talk" unit="Questions by the kind of talk they were asked in">
      <BarList rows={catRows} selected={filters.cat} onPick={(k) => toggle("cat", k, filters.cat)} unit="questions" label="Kind of talk. Choose one to show only its questions" />
    </ChartCard>
  );
  const tag = (
    <ChartCard title="Themes" unit={<>Questions tagged with each theme (a question can carry up to four){themes.all > themes.top.length ? <> · the {themes.top.length} largest of {themes.all}</> : null}</>}>
      <BarList rows={themes.top} selected={filters.tag} onPick={(k) => toggle("tag", k, filters.tag)} unit="questions" columns={2} label="Themes. Choose one to show only its questions" />
      <Tail summary={`All themes · ${themes.rest.length} more`} items={themes.rest} selected={filters.tag} onPick={(k) => toggle("tag", k, filters.tag)} />
    </ChartCard>
  );
  const whoCard = (
    <ChartCard title="Who asked" unit={who ? <>Questions by named people{who.named > who.top.length ? <> · the {who.top.length} who asked most of {nf(who.named)}</> : null}</> : "Questions by the people who asked most"}>
      <div ref={whoRef}>
        {who ? (
          <>
            {who.top.length > 0
              ? <BarList rows={who.top} selected={filters.who} onPick={(k) => toggle("who", k, filters.who)} unit="questions" color="var(--muted)" columns={2} label="Who asked. Choose a person to show only their questions" />
              : <p className="py-4 text-sm text-muted">No named person asked a question in this selection.</p>}
            <div role="group" aria-label="Askers without a name" className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
              <button type="button" aria-pressed={filters.who === UNNAMED} onClick={() => toggle("who", UNNAMED, filters.who)} title="The transcript gives a label, not a name: “Devotee”, “Guest (2)”, “Indian man”"
                className={cn(pressable, filters.who === UNNAMED && "is-active border-accent/40")}>Not named<span className={cn("tabular-nums", filters.who !== UNNAMED && "text-faint")}>{nf(counts.unnamed)}</span></button>
              <button type="button" aria-pressed={filters.who === UNRECORDED} onClick={() => toggle("who", UNRECORDED, filters.who)} title="The transcript does not say who asked (most talks before 1972 are not split by speaker)"
                className={cn(pressable, filters.who === UNRECORDED && "is-active border-accent/40")}>No asker recorded<span className={cn("tabular-nums", filters.who !== UNRECORDED && "text-faint")}>{nf(counts.unrecorded)}</span></button>
              {(ownTotal > 0 || filters.who === OWN) && (
                <button type="button" aria-pressed={filters.who === OWN} onClick={() => toggle("who", OWN, filters.who)} title="Questions Śrīla Prabhupāda himself put to those present (a reviewed list)"
                  className={cn(pressable, filters.who === OWN && "is-active border-accent/40")}>Śrīla Prabhupāda’s own<span className={cn("tabular-nums", filters.who !== OWN && "text-faint")}>{nf(counts.own)}</span></button>
              )}
            </div>
            <Tail summary={`All people · ${nf(who.rest.length)} more`} items={who.rest} selected={filters.who} onPick={(k) => toggle("who", k, filters.who)} />
          </>
        ) : <Reading state={facets} what="Who asked" />}
      </div>
    </ChartCard>
  );

  if (!desktop) {
    const marked = new Set<ChartId>();
    if (filters.y != null || filters.ans != null) marked.add("year");
    if (filters.type) marked.add("type");
    if (filters.cat) marked.add("cat");
    if (filters.tag) marked.add("tag");
    if (filters.who) marked.add("who");
    const panel: Record<ChartId, ReactNode> = { year, type, cat, tag, who: whoCard };
    return (
      <div className={cn(counts.pending && "opacity-60")} aria-busy={counts.pending}>
        <ChartTabs value={chart} onChange={setChart} marked={marked} />
        <div role="tabpanel" id="atlas-panel" aria-labelledby={`atlas-tab-${chart}`}>{panel[chart]}</div>
      </div>
    );
  }
  return (
    <div className={cn("grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)]", counts.pending && "opacity-60")} aria-busy={counts.pending}>
      {year}{type}{cat}
      <div className="grid grid-cols-1 gap-4 md:col-span-2 lg:col-span-3 lg:grid-cols-2">{tag}{whoCard}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ the row of active filters */
/** The title of the talk of `?talk=`, from the year file of its first question (the file its cards read too); null while
    that file is on its way or when the table holds no question of that talk. */
function useTalkTitle(table: Table | undefined, talk: string | null): string | null {
  const i = useMemo(() => { if (!table || !talk) return -1; for (let j = 0; j < table.n; j++) if (table.rows[j][3] === talk) return j; return -1; }, [table, talk]);
  const shard = useKgAsked(table && i >= 0 ? table.shardIds[table.shard[i]] : undefined);
  return table && i >= 0 ? itemOf(shard.data, table.rows[i][0], table.pos[i])?.title || null : null;
}

function ActiveFilters({ filters, people, talkTitle, onRemove, onClear }: { filters: Filters; people: Person[] | undefined; talkTitle: string | null; onRemove: (key: FilterKey) => void; onClear: () => void }) {
  const chips: { key: FilterKey; label: ReactNode }[] = [];
  const b = (x: ReactNode) => <b className="font-semibold">{x}</b>;
  if (filters.y != null) chips.push({ key: "y", label: <>Year: {b(filters.y)}</> });
  if (filters.type) chips.push({ key: "type", label: <>Kind of question: {b(typeLabel(filters.type))}</> });
  if (filters.cat) chips.push({ key: "cat", label: <>Kind of talk: {b(kindOfTalkLabel(filters.cat))}</> });
  if (filters.tag) chips.push({ key: "tag", label: <>Theme: {b(labelOf(filters.tag))}</> });
  if (filters.who) {
    const name = filters.who === UNNAMED ? "someone not named" : filters.who === UNRECORDED || filters.who === OWN ? null : people?.find((p) => p.slug === filters.who)?.name ?? filters.who;
    chips.push({ key: "who", label: name ? <>Asked by: {b(name)}</> : b(filters.who === OWN ? "Śrīla Prabhupāda’s own questions" : "No asker recorded") });
  }
  if (filters.ans != null) chips.push({ key: "ans", label: b(filters.ans ? "Answer point extracted" : "No answer point extracted") });
  if (filters.q.trim()) chips.push({ key: "q", label: <>Wording has: {b(filters.q.trim())}</> });
  if (filters.talk) chips.push({ key: "talk", label: <>Talk: {b(talkTitle ?? filters.talk)}</> });
  return (
    <div role="group" aria-label="Filters in use" className="scrollbar-thin -mx-1 mt-2 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
      <span aria-hidden className="label shrink-0">Filters</span>
      {chips.map((c) => (
        <button key={c.key} type="button" onClick={() => onRemove(c.key)} title="Remove this filter"
          className="tab is-active shrink-0 gap-1.5 border border-accent/40 px-2.5 py-1 text-xs max-md:min-h-11">
          <span>{c.label}</span><X aria-hidden className="size-3" /><span className="sr-only">(remove)</span>
        </button>
      ))}
      <button type="button" onClick={onClear} className="ml-1 shrink-0 rounded-full px-2 py-1 text-xs font-medium text-accent hover:underline max-md:min-h-11">Clear all</button>
    </div>
  );
}

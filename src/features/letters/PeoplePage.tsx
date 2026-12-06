import { memo, useDeferredValue, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as d3 from "d3";
import { Mic, ScrollText, Waypoints } from "lucide-react";
import { useLectures, usePeople } from "@/lib/data";
import { fold, to } from "@/lib/refs";
import type { PersonStub } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Empty, ErrorState, Page, PageHeader, nf } from "@/components/ui";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { recordingsBySpeaker } from "@/features/lectures/lib";
import { AzStrip, ChartTip, Holding, SearchBox, Segmented, Tally, VirtualGrid } from "./parts";
import { KIND_LABEL, activeYears, azOf, initials, matcher, nameKey, plural, tint, useFilters, useQueryParam, useWidth } from "./lib";

type SortKey = "letters" | "talks" | "name";
const SORTS: { value: SortKey; label: string }[] = [{ value: "letters", label: "Most letters" }, { value: "talks", label: "Most talks" }, { value: "name", label: "A–Z" }];

export default function PeoplePage() {
  const index = usePeople();
  // people.json counts transcript files; a recording the archive files twice is one talk, so the talks are counted again
  // here from the talk index, per recording (the index's own number is kept if that list cannot be loaded)
  const lectures = useLectures();
  const people = useMemo(() => {
    if (!index.data || !lectures.data) return { ...index, data: lectures.isError ? index.data : undefined, isLoading: index.isLoading || lectures.isLoading };
    const heard = recordingsBySpeaker(lectures.data);
    return { ...index, data: index.data.map((p) => (p.talks > 0 && heard.has(p.slug) && heard.get(p.slug) !== p.talks ? { ...p, talks: heard.get(p.slug)! } : p)) };
  }, [index, lectures.data, lectures.isLoading, lectures.isError]);
  const [sp, setParams] = useFilters();
  const [q, setQ] = useQueryParam("q");
  const dq = useDeferredValue(q);
  const az = sp.get("az");
  const sort = (SORTS.some((s) => s.value === sp.get("sort")) ? sp.get("sort") : "letters") as SortKey;

  // the site-wide time lens keeps the people whose years in the record (first to last appearance) overlap its period
  const lens = useLensFilter();
  const shown = useMemo(() => (people.data ?? []).filter((p) => !lens.active || (!!p.first && !!p.last && (!lens.to || p.first <= lens.to) && (!lens.from || p.last >= lens.from))), [people.data, lens]);
  const rows = useMemo(() => shown.map((p) => ({ p, key: nameKey(p.name), az: azOf(p.name), hay: fold(p.name) })), [shown]);
  const view = useMemo(() => {
    const match = matcher(dq); const azC = new Map<string, number>();
    const list: typeof rows = [];
    for (const r of rows) {
      if (!match(r.hay)) continue;
      azC.set(r.az, (azC.get(r.az) ?? 0) + 1);
      if (!az || r.az === az) list.push(r);
    }
    list.sort(sort === "name" ? (a, b) => a.key.localeCompare(b.key)
      : sort === "talks" ? (a, b) => b.p.talks - a.p.talks || b.p.letters - a.p.letters || a.key.localeCompare(b.key)
        : (a, b) => b.p.letters - a.p.letters || b.p.talks - a.p.talks || a.key.localeCompare(b.key));
    return { list, azC };
  }, [rows, dq, az, sort]);
  // the people are the pages of persons: an office, people addressed together, a document or "Unknown" (the index's
  // `kind`, A2b-14) is listed and searchable with them, under its own word, but not counted as a person
  const totals = useMemo(() => {
    const d = (people.data ?? []).filter((p) => !p.kind);
    return { persons: d.length, others: (people.data?.length ?? 0) - d.length, recipients: d.filter((p) => p.letters > 0).length, speakers: d.filter((p) => p.talks > 0).length };
  }, [people.data]);

  if (people.isLoading) return <Holding label="Gathering the people…" />;
  if (people.error) return <Page wide><PageHeader title="People" /><ErrorState error={people.error} /></Page>;
  const all = people.data ?? [];

  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "Letters", to: to.letters() }, { label: "People" }]}
        eyebrow="Correspondents & voices"
        title="People"
        lede={<>{nf(totals.persons)} people appear in the archive: {nf(totals.recipients)} received letters and {nf(totals.speakers)} are heard speaking in the recorded talks and conversations.{totals.others > 0 && <> {nf(totals.others)} more names in the list are not one person’s: offices and firms, people addressed together, documents, and letters whose recipient is not recorded.</>}</>}
        actions={<Link to={to.network()} className="btn max-sm:h-11" title="Who spoke in the same talks: the people as a network"><Waypoints className="size-4" aria-hidden />Network</Link>}
      />
      <LensBanner className="mb-4" />
      <PeopleBubbles people={shown} period={lens.active ? lens.label : null} />

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <SearchBox className="min-w-[14rem] flex-1" value={q} onChange={setQ} label="Search people" placeholder="Search a name…" />
        <Segmented label="Sort people" value={sort} options={SORTS} onChange={(v) => setParams({ sort: v === "letters" ? null : v })} />
      </div>
      <div className="mt-3"><AzStrip label="People A to Z" value={az} counts={view.azC} onChange={(l) => setParams({ az: l })} /></div>
      <Tally className="mb-3 mt-5" n={view.list.length} {...(totals.others > 0 ? { noun: "name", plural: "names" } : { noun: "person", plural: "people" })} of={q || az || lens.active ? all.length : null}>
        {lens.active && <>: those whose span in the record, from first to last letter or talk, overlaps {lens.label}. The numbers on the cards count all their letters and talks, in every year.</>}
      </Tally>
      {view.list.length === 0
        ? <Empty>No one by that name in the archive{lens.active ? " within the time lens" : ""}.</Empty>
        : <VirtualGrid label="People" items={view.list} rowHeight={92} minCol={260} maxCols={4} render={(r) => <PersonCard key={r.p.slug} p={r.p} />} />}
    </Page>
  );
}

const PersonCard = memo(function PersonCard({ p }: { p: PersonStub }) {
  const years = activeYears(p);
  return (
    <div role="listitem" className="h-full min-w-0"><article className="group relative flex h-full min-w-0 items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition-[transform,border-color,box-shadow] duration-200 focus-within:border-accent hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-e2">
      <div aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full border border-line bg-raised font-sans text-base font-semibold text-muted">{initials(p.name)}</div>
      <div className="min-w-0 flex-1">
        <h3 className="font-sans text-base font-semibold leading-tight text-ink">
          <Link to={to.person(p.slug)} className="block truncate outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-accent">{p.name}</Link>
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
          {p.kind && <span>{KIND_LABEL[p.kind]}</span>}
          {p.letters > 0 && <span className="flex items-center gap-1"><ScrollText className="size-3.5 text-letters" aria-hidden /><span className="tabular-nums">{plural(p.letters, "letter")}</span></span>}
          {p.talks > 0 && <span className="flex items-center gap-1"><Mic className="size-3.5 text-lectures" aria-hidden /><span className="tabular-nums">{plural(p.talks, "talk")}</span></span>}
          {years && <span className="tabular-nums text-faint">{years}</span>}
        </div>
      </div>
    </article></div>
  );
});

/** Packed bubbles: the ~150 people who received the most letters; area = letters received. Hidden on a phone, where the
 *  bubbles are too small to read or touch: the ranked list beside it says the same there. */
function PeopleBubbles({ people, period }: { people: PersonStub[]; period: string | null }) {
  const navigate = useNavigate();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<string | null>(null);
  const top = useMemo(() => people.filter((p) => p.letters > 0 && !p.kind).sort((a, b) => b.letters - a.letters || a.name.localeCompare(b.name)).slice(0, 150), [people]);
  const size = Math.min(width, 620);
  const nodes = useMemo(() => {
    if (!size || !top.length) return [];
    type N = { children: PersonStub[] } | PersonStub;
    const root = d3.hierarchy<N>({ children: top }, (d) => ("children" in d ? d.children : undefined)).sum((d) => ("letters" in d ? d.letters : 0));
    return d3.pack<N>().size([size, size]).padding(size < 420 ? 2 : 3)(root).leaves().map((n) => ({ x: n.x, y: n.y, r: n.r, p: n.data as PersonStub }));
  }, [top, size]);
  if (!top.length) return null;
  const h = hover ? nodes.find((n) => n.p.slug === hover) : undefined;
  const max = top[0].letters;

  return (
    <section aria-label="Most frequent correspondents" className="card overflow-hidden p-4 sm:p-6">
      <div className="mb-2">
        <h2 className="h-card">The circle of correspondents</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          The {top.length} people who received the most letters{period ? <>, among those whose span in the record overlaps {period} (the numbers count all years)</> : null}.
          <span className="max-sm:hidden"> Each bubble's area is the number of letters; select one to meet the person.</span>
        </p>
      </div>
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,620px)_minmax(0,1fr)]">
        <div ref={ref} className="relative mx-auto w-full max-w-[620px] max-sm:hidden">
          {size > 0 && (
            <svg width={size} height={size} role="group" aria-label={`Bubble chart of the ${top.length} people who received the most letters; the area of a bubble is the number of letters. The same people are in the list below, most letters first.`} className="block select-none" onMouseLeave={() => setHover(null)}>
              {nodes.map((n, i) => {
                // a name is written only where the whole of it fits (bubbles of 28 px radius and more); the rest are named on hover and in the list
                const fs = Math.min(15, (n.r * 1.84) / (n.p.name.length * 0.57));
                const label = n.r >= 28 && fs >= 11 ? n.p.name : "";
                const on = hover === n.p.slug;
                return (
                  <g key={n.p.slug} role="link" tabIndex={i < 12 ? 0 : -1} aria-label={`${n.p.name}: ${plural(n.p.letters, "letter")}`} transform={`translate(${n.x},${n.y})`}
                    className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-[var(--ink)]"
                    onMouseEnter={() => setHover(n.p.slug)} onFocus={() => setHover(n.p.slug)} onBlur={() => setHover(null)}
                    onClick={() => navigate(to.person(n.p.slug))} onKeyDown={(e) => { if (e.key === "Enter") navigate(to.person(n.p.slug)); }}>
                    <circle r={n.r} strokeWidth={on ? 2 : n.p.talks > 0 ? 1.6 : 1} style={{ fill: tint("var(--c-letters)", on ? 46 : 24), stroke: n.p.talks > 0 ? "var(--c-lectures)" : tint("var(--c-letters)", 62), transition: "fill .15s" }} />
                    {label && <text textAnchor="middle" dy={n.r > 34 ? "-0.15em" : "0.35em"} fontSize={fs} fontWeight={600} pointerEvents="none" style={{ fill: "var(--ink)", fontFamily: "var(--font-sans)" }}>{label}</text>}
                    {label && n.r > 34 && <text textAnchor="middle" dy="1.3em" fontSize={11} pointerEvents="none" style={{ fill: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>{nf(n.p.letters)}</text>}
                  </g>
                );
              })}
            </svg>
          )}
          {h && (
            <ChartTip x={h.x} y={h.y - h.r} width={size}>
              <div className="text-sm font-semibold text-ink">{h.p.name}</div>
              <div className="mt-0.5 tabular-nums">{plural(h.p.letters, "letter")} received{h.p.talks > 0 ? ` · speaks in ${plural(h.p.talks, "talk")}` : ""}</div>
              {activeYears(h.p) && <div className="tabular-nums text-faint">{activeYears(h.p)}</div>}
            </ChartTip>
          )}
        </div>
        <div className="min-w-0">
          <div className="label mb-3">Most letters received</div>
          <ol className="space-y-1.5">
            {top.slice(0, 12).map((p, i) => (
              <li key={p.slug}>
                <Link to={to.person(p.slug)} onMouseEnter={() => setHover(p.slug)} onMouseLeave={() => setHover(null)} className={cn("group grid grid-cols-[1.5rem_minmax(0,9rem)_minmax(0,1fr)_2.5rem] items-center gap-2 rounded-lg px-1 py-0.5 text-sm max-sm:min-h-11 max-sm:py-2", hover === p.slug && "bg-raised")}>
                  <span className="text-right text-xs tabular-nums text-faint">{i + 1}</span>
                  <span className="truncate text-ink group-hover:text-accent">{p.name}</span>
                  <span aria-hidden className="h-2 rounded-r-[4px]" style={{ width: `${Math.max(2, (p.letters / max) * 100)}%`, background: "var(--c-letters)" }} />
                  <span className="text-right tabular-nums text-muted">{nf(p.letters)}</span>
                </Link>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted max-sm:hidden">
            <span className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-full border" style={{ background: tint("var(--c-letters)", 24), borderColor: tint("var(--c-letters)", 62) }} />Area = letters received</span>
            <span className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-full border-2" style={{ borderColor: "var(--c-lectures)" }} />Ring = also heard in recorded talks</span>
          </div>
        </div>
      </div>
    </section>
  );
}

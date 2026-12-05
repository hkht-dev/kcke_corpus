import { memo, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import * as d3 from "d3";
import { ArrowLeft, FileJson, Mic, ScrollText, X } from "lucide-react";
import { indexUrl, useLectureMap, useLetterMap, usePerson } from "@/lib/data";
import { catLabel, to } from "@/lib/refs";
import type { LectureStub, LetterStub } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { ChartTip, Segmented, VirtualGrid } from "./parts";
import { MONTHS, byDate, dateParts, inLensLoose, isFullDate, letterDate, monthKey, niceDate, plural, snippet, tint, useFilters, useWidth } from "./lib";
import { activeYears } from "./PeoplePage";

type Item = { kind: "T"; id: string; d: string | null; letter?: LetterStub } | { kind: "L"; id: string; d: string | null; talk?: LectureStub };
type TypeKey = "all" | "letters" | "talks";

export default function PersonPage() {
  const { slug = "" } = useParams<{ slug: string }>();
  const person = usePerson(slug);
  const letters = useLetterMap();
  const talks = useLectureMap();
  const [sp, setParams] = useFilters();
  const type = (["letters", "talks"].includes(sp.get("type") ?? "") ? sp.get("type") : "all") as TypeKey;
  const order = sp.get("order") === "new" ? "new" : "old";
  const month = sp.get("m");
  const p = person.data;

  const items = useMemo<Item[]>(() => {
    if (!p) return [];
    const out: Item[] = [];
    for (const id of p.letterIds ?? []) { const l = letters.data?.get(id); out.push({ kind: "T", id, d: letterDate({ id, d: l?.d ?? null }), letter: l }); }
    for (const id of p.lectureIds ?? []) { const t = talks.data?.get(id); out.push({ kind: "L", id, d: t?.d ?? null, talk: t }); }
    return out.sort((a, b) => byDate(a.d, b.d) || a.id.localeCompare(b.id));
  }, [p, letters.data, talks.data]);
  // This page is about one person, so the stats and the activity chart stay whole; the list below follows the site-wide time lens.
  const lens = useLensFilter();
  const feed = useMemo(() => {
    const f = items.filter((it) => inLensLoose(it.d, lens) && (type === "all" || (type === "letters") === (it.kind === "T")) && (!month || monthKey(it.d) === month));
    return order === "new" ? f.reverse() : f;
  }, [items, type, month, order, lens]);
  const words = useMemo(() => items.reduce((s, it) => s + (it.kind === "T" ? it.letter?.wc ?? 0 : 0), 0), [items]);
  const places = useMemo(() => new Set(items.flatMap((it) => (it.kind === "T" && it.letter?.loc ? [it.letter.loc] : []))).size, [items]);

  if (person.isLoading) return <Page><Loading label="Finding this person…" /></Page>;
  if (person.error || !p) {
    return (
      <Page>
        <PageHeader crumbs={[{ label: "People", to: to.people() }, { label: slug }]} title="Person not found" />
        <ErrorState error={person.error ?? new Error("No record for this person")} />
        <Link to={to.people()} className="mt-6 inline-flex items-center gap-2 text-accent hover:underline"><ArrowLeft className="size-4" />Back to people</Link>
      </Page>
    );
  }
  const nLetters = p.letterIds?.length ?? p.letters; const nTalks = p.lectureIds?.length ?? p.talks;
  const years = activeYears(p);
  const indexLoading = (nLetters > 0 && letters.isLoading) || (nTalks > 0 && talks.isLoading) || (!letters.data && !talks.data);
  const monthLabel = month ? `${MONTHS[+month.slice(5) - 1] ?? ""} ${month.slice(0, 4)}` : "";

  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "Letters", to: to.letters() }, { label: "People", to: to.people() }, { label: p.name }]}
        eyebrow={nLetters > 0 && nTalks > 0 ? "Correspondent & voice in the talks" : nLetters > 0 ? "Correspondent" : "Voice in the talks"}
        title={p.name}
        lede={p.aliases?.length ? <span className="text-base">Also appears as {p.aliases.map((a, i) => <span key={a}>{i > 0 && ", "}<span className="text-ink">{a}</span></span>)}</span> : undefined}
        actions={<BookmarkButton kind="person" id={p.slug} title={p.name} href={to.person(p.slug)} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Letters received" value={nf(nLetters)} sub={nLetters > 0 ? <Link to={`${to.letters()}?to=${encodeURIComponent(p.slug)}`} className="hover:text-accent">Open in the letter explorer →</Link> : undefined} />
        <Stat label="Talks with their voice" value={nf(nTalks)} sub={nTalks > 0 ? "Recorded talks & conversations" : undefined} />
        <Stat label="Active" value={years ?? "—"} sub={p.first && p.last ? `${niceDate(p.first, true)} → ${niceDate(p.last, true)}` : undefined} />
        <Stat label="Words written to them" value={nf(words)} sub={places > 0 ? `from ${plural(places, "place")}` : undefined} />
      </div>

      {indexLoading ? <Loading label="Collecting letters and talks…" /> : (
        <>
          <ActivityTimeline items={items} month={month} onMonth={(m) => setParams({ m })} />

          <div className="mb-4 mt-8 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-display text-xl font-semibold text-ink sm:text-2xl">In date order</h2>
            {month && (
              <button type="button" onClick={() => setParams({ m: null })} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-accent/60 bg-accent-soft px-3 text-sm text-accent">
                {monthLabel}<X className="size-3.5" aria-hidden /><span className="sr-only">Clear month filter</span>
              </button>
            )}
            <Segmented label="Show" value={type} onChange={(v) => setParams({ type: v === "all" ? null : v })}
              options={[{ value: "all", label: <>All <span className="tabular-nums text-faint">{nf(nLetters + nTalks)}</span></> }, { value: "letters", label: <>Letters <span className="tabular-nums text-faint">{nf(nLetters)}</span></> }, { value: "talks", label: <>Talks <span className="tabular-nums text-faint">{nf(nTalks)}</span></> }]} />
            <Segmented label="Order" value={order} onChange={(v) => setParams({ order: v === "old" ? null : v })} options={[{ value: "old", label: "Oldest" }, { value: "new", label: "Newest" }]} />
          </div>
          <LensBanner className="mb-4" />
          {feed.length === 0
            ? <Empty>Nothing of this kind{month ? ` in ${monthLabel}` : ""}{lens.active ? " within the time lens" : ""}.</Empty>
            : <VirtualGrid label={`Letters and talks: ${p.name}`} items={feed} rowHeight={124} minCol={360} maxCols={2} render={(it) => <FeedCard key={it.kind + it.id} it={it} />} />}
        </>
      )}
      <p className="mt-8 text-xs text-faint">
        <a href={indexUrl(`people/${encodeURIComponent(p.slug)}.json`)} className="inline-flex items-center gap-1.5 hover:text-accent"><FileJson className="size-3.5" />View this person's index record (JSON)</a>
      </p>
    </Page>
  );
}

const FeedCard = memo(function FeedCard({ it }: { it: Item }) {
  const isLetter = it.kind === "T";
  const stub = isLetter ? it.letter : it.talk;
  const href = isLetter ? to.letter(it.id) : to.lecture(it.id);
  const loc = stub?.loc ?? null; const place = stub?.place ?? null;
  return (
    <article role="listitem" className={cn("group relative flex h-full min-w-0 gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-4 transition-[transform,border-color,box-shadow] duration-200 focus-within:border-accent hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/10", isLetter ? "hover:border-letters/50" : "hover:border-lectures/50")}>
      <div aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full", isLetter ? "bg-letters/12 text-letters" : "bg-lectures/12 text-lectures")}>
        {isLetter ? <ScrollText className="size-4" /> : <Mic className="size-4" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
          {isFullDate(it.d) ? <Link to={to.day(it.d)} className="relative z-10 shrink-0 font-medium tabular-nums hover:text-accent">{niceDate(it.d, true)}</Link> : <span className="shrink-0 font-medium">{niceDate(it.d)}</span>}
          {loc && <span aria-hidden className="text-faint">·</span>}
          {loc && (place ? <Link to={to.place(place)} className="relative z-10 truncate hover:text-accent">{loc}</Link> : <span className="truncate">{loc}</span>)}
          <span className="ml-auto shrink-0 pl-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">{isLetter ? "Letter" : it.talk ? catLabel(it.talk.cat) : "Talk"}</span>
        </div>
        <Link to={href} className="mt-1 outline-none after:absolute after:inset-0 after:content-['']">
          {isLetter
            ? <p className="line-clamp-2 font-serif text-[15px] leading-snug text-ink/90 group-hover:text-ink">{it.letter ? snippet(it.letter.sn) : it.id}</p>
            : <p className="line-clamp-2 font-display text-[17px] font-semibold leading-snug text-ink group-hover:text-accent">{it.talk?.t || it.id}</p>}
        </Link>
        <div className="mt-auto flex items-center gap-3 pt-1.5 text-xs text-faint">
          {stub && <span className="tabular-nums">{nf(stub.wc)} words</span>}
          {stub && stub.refs.length > 0 && <span className="tabular-nums">{plural(stub.refs.length, "verse")} cited</span>}
          {!isLetter && it.talk?.qa && <span>Q&amp;A</span>}
        </div>
      </div>
    </article>
  );
});

/** Letters received (up) and talks spoken in (down) per month, on one shared count scale. Click a month to filter the feed. */
function ActivityTimeline({ items, month, onMonth }: { items: Item[]; month: string | null; onMonth: (m: string | null) => void }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const model = useMemo(() => {
    const counts = new Map<string, [number, number]>(); let undated = 0; let y0 = Infinity, y1 = -Infinity;
    for (const it of items) {
      const k = monthKey(it.d); const p = dateParts(it.d);
      if (!k || !p) { undated++; continue; }
      const c = counts.get(k) ?? [0, 0]; c[it.kind === "T" ? 0 : 1]++; counts.set(k, c);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    if (!counts.size) return null;
    const months: { key: string; y: number; m: number; letters: number; talks: number }[] = [];
    for (let y = y0; y <= y1; y++) for (let m = 1; m <= 12; m++) { const key = `${y}-${String(m).padStart(2, "0")}`; const c = counts.get(key); months.push({ key, y, m, letters: c?.[0] ?? 0, talks: c?.[1] ?? 0 }); }
    return { months, y0, y1, undated, maxL: d3.max(months, (d) => d.letters) ?? 0, maxT: d3.max(months, (d) => d.talks) ?? 0 };
  }, [items]);
  if (!model) return null;

  const { months, maxL, maxT } = model;
  const both = maxL > 0 && maxT > 0;
  const M = { l: 30, r: 10, t: 12, b: 24 };
  const H = both ? 220 : 170;
  const innerW = Math.max(10, width - M.l - M.r); const innerH = H - M.t - M.b;
  const x = d3.scaleBand<string>().domain(months.map((d) => d.key)).range([0, innerW]).paddingInner(months.length > 80 ? 0.12 : 0.22);
  const unit = innerH / Math.max(1, maxL + maxT);              // one shared scale: pixels per item, both directions
  const base = M.t + (maxL > 0 ? maxL * unit : 0);              // the baseline between letters (above) and talks (below)
  const bw = Math.max(1, x.bandwidth());
  const ticks = (max: number) => d3.ticks(0, max, Math.max(1, Math.min(4, Math.floor((max * unit) / 22)))).filter((t) => t > 0 && Number.isInteger(t));
  const yearStep = Math.max(1, Math.ceil(((model.y1 - model.y0 + 1) * 34) / innerW));
  const h = hover !== null ? months[hover] : undefined;
  const pick = (clientX: number, el: SVGSVGElement) => {
    const px = clientX - el.getBoundingClientRect().left - M.l;
    return px < 0 || px > innerW ? null : Math.max(0, Math.min(months.length - 1, Math.floor((px / innerW) * months.length)));
  };
  const C = { letters: "var(--c-letters)", talks: "var(--c-lectures)" };

  return (
    <section aria-label="Activity over time" className="card mt-6 overflow-hidden p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">Activity, month by month</h2>
          <p className="mt-1 text-sm text-muted">Select a month to see only what happened then.</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          {maxL > 0 && <span className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-[3px]" style={{ background: C.letters }} />Letters received{both ? " (up)" : ""}</span>}
          {maxT > 0 && <span className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-[3px]" style={{ background: C.talks }} />Talks{both ? " (down)" : ""}</span>}
        </div>
      </div>
      <div ref={ref} className="relative">
        {width > 0 && (
          <svg width={width} height={H} role="img" className="block select-none"
            aria-label={`Letters and talks per month, ${model.y0} to ${model.y1}. Busiest month: ${maxL} letters, ${maxT} talks.`}
            onMouseMove={(e) => setHover(pick(e.clientX, e.currentTarget))} onMouseLeave={() => setHover(null)}
            onClick={(e) => { const i = pick(e.clientX, e.currentTarget); if (i === null) return; const d = months[i]; if (d.letters + d.talks > 0) onMonth(month === d.key ? null : d.key); }}>
            {/* count axis: one scale, read up for letters and down for talks */}
            {maxL > 0 && ticks(maxL).map((t) => (
              <g key={`u${t}`}><line x1={M.l} x2={width - M.r} y1={base - t * unit} y2={base - t * unit} style={{ stroke: "var(--line)" }} strokeDasharray="2 4" /><text x={M.l - 6} y={base - t * unit} textAnchor="end" dominantBaseline="central" fontSize={10} style={{ fill: "var(--faint)", fontVariantNumeric: "tabular-nums" }}>{t}</text></g>
            ))}
            {maxT > 0 && ticks(maxT).map((t) => (
              <g key={`d${t}`}><line x1={M.l} x2={width - M.r} y1={base + t * unit} y2={base + t * unit} style={{ stroke: "var(--line)" }} strokeDasharray="2 4" /><text x={M.l - 6} y={base + t * unit} textAnchor="end" dominantBaseline="central" fontSize={10} style={{ fill: "var(--faint)", fontVariantNumeric: "tabular-nums" }}>{t}</text></g>
            ))}
            {h && <rect x={M.l + (x(h.key) ?? 0) - 1} y={M.t} width={bw + 2} height={innerH} rx={2} style={{ fill: tint("var(--ink)", 9, "transparent") }} />}
            <g transform={`translate(${M.l},0)`}>
              {months.map((d) => {
                const dim = month !== null && month !== d.key;
                const r = Math.min(3, bw / 2);
                return (
                  <g key={d.key} opacity={dim ? 0.3 : 1}>
                    {d.letters > 0 && <path d={roundedBar(x(d.key) ?? 0, base - d.letters * unit, bw, d.letters * unit, r, "up")} style={{ fill: C.letters }} />}
                    {d.talks > 0 && <path d={roundedBar(x(d.key) ?? 0, base + (both ? 1 : 0), bw, d.talks * unit, r, "down")} style={{ fill: C.talks }} />}
                  </g>
                );
              })}
            </g>
            <line x1={M.l} x2={width - M.r} y1={base} y2={base} style={{ stroke: "var(--faint)" }} strokeWidth={1} />
            {/* year axis */}
            {d3.range(model.y0, model.y1 + 1).map((y, i) => {
              const xx = M.l + (x(`${y}-01`) ?? 0);
              return (
                <g key={y}>
                  <line x1={xx} x2={xx} y1={H - M.b} y2={H - M.b + 4} style={{ stroke: "var(--faint)" }} />
                  {i % yearStep === 0 && <text x={xx + 3} y={H - 6} fontSize={10.5} style={{ fill: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>{y}</text>}
                </g>
              );
            })}
          </svg>
        )}
        {h && (
          <ChartTip x={M.l + (x(h.key) ?? 0) + bw / 2} y={M.t + 6} width={width}>
            <div className="font-medium text-ink">{MONTHS[h.m - 1]} {h.y}</div>
            {maxL > 0 && <div className="mt-0.5 flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm" style={{ background: C.letters }} /><span className="tabular-nums text-ink">{h.letters}</span> {h.letters === 1 ? "letter" : "letters"} received</div>}
            {maxT > 0 && <div className="flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm" style={{ background: C.talks }} /><span className="tabular-nums text-ink">{h.talks}</span> {h.talks === 1 ? "talk" : "talks"}</div>}
          </ChartTip>
        )}
      </div>
      {model.undated > 0 && <p className="mt-2 text-xs text-faint">{plural(model.undated, "item")} without a known month {model.undated === 1 ? "is" : "are"} listed below but not charted.</p>}
    </section>
  );
}

/** A bar rounded only at its data end, square at the baseline. */
function roundedBar(x: number, y: number, w: number, h: number, r: number, dir: "up" | "down"): string {
  const rr = Math.min(r, h, w / 2);
  return dir === "up"
    ? `M${x},${y + h}V${y + rr}a${rr},${rr} 0 0 1 ${rr},${-rr}H${x + w - rr}a${rr},${rr} 0 0 1 ${rr},${rr}V${y + h}Z`
    : `M${x},${y}V${y + h - rr}a${rr},${rr} 0 0 0 ${rr},${rr}H${x + w - rr}a${rr},${rr} 0 0 0 ${rr},${-rr}V${y}Z`;
}
